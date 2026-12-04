"""Lifecycle ownership and retirement planning on new temporary fixtures only."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import uuid

import artifact_lifecycle as lifecycle


class LifecycleTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        base = Path(self.temporary.name).resolve()
        self.root = base / 'source'
        self.root.mkdir()
        self.target = base / 'target'

    def invocation(self):
        return lifecycle.ArtifactInvocation(self.root, self.target, operation='fixture')

    def candidate(self, *, retained=None):
        with self.invocation() as invocation:
            member = invocation.create_directory('frozen-artifacts')
            receipt = member / 'build-input-receipt.json'
            receipt.write_text('{"fixture":true}', encoding='utf-8')
            invocation.bind_receipt(member, receipt)
            if retained:
                invocation.retain(member, retained)
        return invocation.path, member, receipt

    def explicit_candidates(self):
        current, previous = self.candidate(), self.candidate()
        return {current[2]: 'current', previous[2]: 'previous-verified'}

    def test_exact_unique_members_terminal_state_and_no_qualification(self):
        with self.invocation() as invocation:
            paths = {kind: invocation.create_directory(kind) for kind in
                     ('frozen-artifacts', 'package-inputs', 'checks', 'dist')}
            invocation.add_reference(paths['frozen-artifacts'], paths['package-inputs'])
            self.assertEqual(json.loads(invocation.path.read_text())['state'], 'started')
        data = json.loads(invocation.path.read_text())
        self.assertEqual(data['state'], 'finished')
        self.assertEqual(data['targetRoot'], str(self.target))
        self.assertEqual(data['sourceRoot'], str(self.root))
        self.assertEqual(len({item['path'] for item in data['members']}), 4)
        self.assertEqual(paths['dist'].parent, self.root / 'dist')
        self.assertEqual(data['members'][0]['references'], [str(paths['package-inputs'])])
        self.assertNotIn('sha256', json.dumps(data))
        self.assertNotIn('PASS', json.dumps(data))
        with self.invocation() as another:
            self.assertNotEqual(invocation.path, another.path)

    def test_existing_directory_and_parent_escape_never_adopted(self):
        with self.invocation() as invocation:
            existing = self.target / 'weftext-checks' / 'existing'
            existing.mkdir(parents=True)
            original = existing / 'original'
            original.write_bytes(b'untouched')
            with self.assertRaises(FileExistsError):
                invocation.create_directory('checks', 'existing')
            for name in ('../escape', '..', 'a/b', 'a\\b', 'C:outside', 'alias.', 'CON.txt'):
                with self.assertRaises(ValueError):
                    invocation.create_directory('checks', name)
            self.assertEqual(invocation.data['members'], [])
            self.assertEqual(original.read_bytes(), b'untouched')

    def test_exception_and_unfinished_invocation_preserve_members(self):
        failed = self.invocation()
        with self.assertRaisesRegex(RuntimeError, 'fixture failure'):
            with failed:
                failed_member = failed.create_directory('checks')
                raise RuntimeError('fixture failure')
        started = self.invocation().__enter__()
        started_member = started.create_directory('checks')
        result = lifecycle.plan_retirement([failed.path, started.path])
        self.assertFalse(result['candidates'])
        self.assertEqual({row['path'] for row in result['retained']},
                         {str(failed_member), str(started_member)})
        self.assertIn('invocation-failed', result['retained'][0]['reasons'] + result['retained'][1]['reasons'])
        self.assertEqual(json.loads(failed.path.read_text())['state'], 'failed')

    def test_proven_missing_source_remains_a_protected_consumer(self):
        with self.invocation() as live:
            dependency = live.create_directory('checks')
            unrelated = live.create_directory('checks')
        historical = self.root.with_name('historical')
        historical.mkdir()
        with lifecycle.ArtifactInvocation(historical, self.target) as archived:
            member = archived.create_directory('checks')
            archived.add_reference(member, dependency)
        replacement = historical.with_name('replacement')
        replacement.mkdir()
        historical.rmdir()
        digest = hashlib.sha256(archived.path.read_bytes()).hexdigest()
        verifier = lambda path, run: path == archived.path and run['_runSha256'] == digest
        runs = [live.path, archived.path]

        without_proof = lifecycle.plan_retirement(runs)
        self.assertTrue(without_proof['unknown'])
        self.assertEqual(without_proof['candidates'], [])
        plan = lifecycle.plan_retirement(runs, verify_archived_run=verifier)
        self.assertEqual(plan['unknown'], [])
        self.assertEqual([row['path'] for row in plan['candidates']], [str(unrelated)])
        retained = {row['path']: row for row in plan['retained']}
        self.assertIn('archived-source-custody', retained[str(member)]['reasons'])
        self.assertIn('referenced-by-retained-member:' + str(member), retained[str(dependency)]['reasons'])
        lifecycle.validate_selection(plan['candidates'][0], verify_archived_run=verifier)
        with self.assertRaisesRegex(ValueError, 'original live source owner'):
            lifecycle.validate_selection(retained[str(member)], verify_archived_run=verifier)

        # Neither altered metadata nor a replacement checkout inherits proof.
        original = archived.path.read_bytes()
        archived.path.write_bytes(original + b' ')
        self.assertFalse(lifecycle.plan_retirement(runs, verify_archived_run=verifier)['candidates'])
        archived.path.write_bytes(original)
        replacement.rename(historical)
        self.assertFalse(lifecycle.plan_retirement(runs, verify_archived_run=verifier)['candidates'])

    def test_undocumented_started_invocation_blocks_unrelated_candidates(self):
        with self.invocation() as live:
            live.create_directory('checks')
        historical = self.root.with_name('interrupted')
        historical.mkdir()
        interrupted = lifecycle.ArtifactInvocation(historical, self.target).__enter__()
        interrupted.create_directory('package-inputs')
        historical.rmdir()
        plan = lifecycle.plan_retirement([live.path], verify_archived_run=lambda *_: False)
        self.assertEqual(plan['candidates'], [])
        self.assertEqual([row['run'] for row in plan['unknown']], [str(interrupted.path)])
        self.assertIn('unknown-invocation-records', plan['retained'][0]['reasons'])

    def test_no_default_frozen_retirement_and_finished_checks_are_only_candidates(self):
        with self.invocation() as invocation:
            paths = {kind: invocation.create_directory(kind) for kind in
                     ('frozen-artifacts', 'package-inputs', 'checks', 'dist')}
        result = lifecycle.plan_retirement([invocation.path])
        self.assertEqual([row['path'] for row in result['candidates']], [str(paths['checks'])])
        self.assertEqual(len(result['retained']), 3)
        self.assertTrue(all('current-and-previous-candidates-not-explicit' in row['reasons']
                            for row in result['retained']))
        self.assertTrue(result['planningOnly'])
        self.assertFalse(result['deletionAuthorized'])
        self.assertTrue(result['nonAtomic'])
        self.assertIn('unknown', result['externalConsumers'])
        self.assertTrue(all(path.is_dir() for path in paths.values()))

    def test_current_previous_and_frozen_delivery_keep_reference_closure_across_runs(self):
        pins = self.explicit_candidates()
        with self.invocation() as dependency:
            package = dependency.create_directory('package-inputs')
            unrelated = dependency.create_directory('frozen-artifacts')
        with self.invocation() as delivery:
            dist = delivery.create_directory('dist')
            delivery.add_reference(dist, package)
            delivery.retain(dist, 'frozen-delivery')
        old = self.candidate()
        requested = [dependency.path, delivery.path, old[0]]
        result = lifecycle.plan_retirement(requested, keep_receipts=pins)
        self.assertFalse(result['unknown'])
        self.assertEqual({row['path'] for row in result['candidates']}, {str(unrelated), str(old[1])})
        retained = {row['path']: row['reasons'] for row in result['retained']}
        self.assertIn('frozen-delivery', retained[str(dist)])
        self.assertIn('referenced-by-retained-member:' + str(dist), retained[str(package)])

    def test_pins_require_distinct_finished_frozen_candidates_for_same_source(self):
        current, old = self.candidate(), self.candidate()
        result = lifecycle.plan_retirement([old[0]], keep_receipts={current[2]: 'current'},
                                           keep_runs={current[0]: 'previous-verified'})
        self.assertFalse(result['candidates'])
        failed = self.invocation()
        with self.assertRaises(RuntimeError):
            with failed:
                failed_member = failed.create_directory('frozen-artifacts')
                raise RuntimeError('not a completed candidate')
        result = lifecycle.plan_retirement([old[0]], keep_receipts={current[2]: 'current'},
                                           keep_runs={failed.path: 'previous-verified'})
        self.assertFalse(result['candidates'])
        other_source = self.root.with_name('different-source')
        other_source.mkdir()
        with lifecycle.ArtifactInvocation(other_source, self.target) as different:
            different.create_directory('frozen-artifacts')
        result = lifecycle.plan_retirement([old[0]], keep_receipts={current[2]: 'current'},
                                           keep_runs={different.path: 'previous-verified'})
        self.assertFalse(result['candidates'])
        self.assertTrue(failed_member.exists())

    def test_verified_current_can_only_pin_an_unregistered_frozen_directory(self):
        previous, old = self.candidate(), self.candidate()
        current = self.target / 'weftext-build-artifacts' / 'pre-lifecycle'
        current.mkdir()
        key = (str(self.target), str(self.root))
        result = lifecycle.plan_retirement([old[0]], keep_receipts={previous[2]: 'previous-verified'},
                                           verified_current={key: current})
        self.assertEqual([row['path'] for row in result['candidates']], [str(old[1])])
        without_previous = lifecycle.plan_retirement([old[0]], verified_current={key: current})
        self.assertFalse(without_previous['candidates'])
        for forbidden in (previous[1], self.root, current / 'nested'):
            with self.assertRaises(ValueError):
                lifecycle.plan_retirement([old[0]], verified_current={key: forbidden})
        self.assertTrue(current.is_dir())

    def test_frozen_owner_source_returns_the_original_checkout(self):
        _, member, _ = self.candidate()
        self.assertEqual(lifecycle.frozen_owner_source(self.target, member), self.root)
        self.assertIsNone(lifecycle.frozen_owner_source(self.target, member.with_name('different')))

    def test_selected_current_and_previous_receipts_still_remain_held(self):
        current, previous, old = self.candidate(), self.candidate(), self.candidate()
        result = lifecycle.plan_retirement([current[0], previous[0], old[0]],
                    keep_receipts={current[2]: 'current', previous[2]: 'previous-verified'})
        self.assertEqual([row['path'] for row in result['candidates']], [str(old[1])])
        held = {row['path']: row['reasons'] for row in result['retained']}
        self.assertIn('current', held[str(current[1])])
        self.assertIn('previous-verified', held[str(previous[1])])

    def test_later_exception_changes_explicit_finish_to_failed(self):
        invocation = self.invocation()
        with self.assertRaises(RuntimeError):
            with invocation:
                invocation.create_directory('checks')
                invocation.finish()
                raise RuntimeError('post-finish failure')
        self.assertEqual(json.loads(invocation.path.read_text())['state'], 'failed')
        self.assertFalse(lifecycle.plan_retirement([invocation.path])['candidates'])

    def test_unselected_run_and_started_run_protect_selected_dependency(self):
        with self.invocation() as dependency:
            checks = dependency.create_directory('checks')
        with self.invocation() as consumer:
            other = consumer.create_directory('checks')
            consumer.add_reference(other, checks)
        result = lifecycle.plan_retirement([dependency.path])
        self.assertFalse(result['candidates'])
        self.assertIn('referenced-by-retained-member:' + str(other), result['retained'][0]['reasons'])
        active = self.invocation().__enter__()
        active_member = active.create_directory('checks')
        active.add_reference(active_member, other)
        result = lifecycle.plan_retirement([dependency.path, consumer.path, active.path])
        self.assertFalse(result['candidates'])

    def test_unknown_records_and_unknown_keep_receipts_block_retirement(self):
        with self.invocation() as invocation:
            invocation.create_directory('checks')
        result = lifecycle.plan_retirement([invocation.path], keep_receipts={self.root / 'unknown': 'current'})
        self.assertFalse(result['candidates'])
        self.assertTrue(result['unknown'])
        (invocation.path.parent / 'unrecognized.json').write_text('{}', encoding='utf-8')
        result = lifecycle.plan_retirement([invocation.path])
        self.assertFalse(result['candidates'])
        self.assertIn('unknown-invocation-records', result['retained'][0]['reasons'])
        self.assertTrue(result['unknown'])

    def test_overlapping_owner_in_two_targets_blocks_both_targets(self):
        with self.invocation() as left:
            shared = left.create_directory('dist', 'shared-candidate')
            left_checks = left.create_directory('checks')
        other_target = self.target.with_name('other-target')
        with lifecycle.ArtifactInvocation(self.root, other_target) as right:
            right_checks = right.create_directory('checks')
        # A second target's malformed ownership history can still describe the
        # same physical dist directory. Neither target may become a candidate,
        # regardless of which registry is enumerated first.
        data = json.loads(right.path.read_text())
        data['members'].append(json.loads(left.path.read_text())['members'][0])
        right.path.write_text(json.dumps(data), encoding='utf-8')
        result = lifecycle.plan_retirement([left.path, right.path])
        self.assertFalse(result['candidates'])
        held = {item['path']: item['reasons'] for item in result['retained']}
        self.assertEqual(set(held), {str(shared), str(left_checks), str(right_checks)})
        self.assertTrue(all('unknown-invocation-records' in reasons for reasons in held.values()))
        self.assertTrue(any('Multiple invocation owners' in item['reason'] for item in result['unknown']))
        self.assertTrue(all(path.is_dir() for path in (shared, left_checks, right_checks)))

    def test_unknown_directory_cannot_be_referenced_or_selected_by_name(self):
        with self.invocation() as invocation:
            member = invocation.create_directory('checks')
            unowned = member.parent / 'old-checks'
            unowned.mkdir()
            with self.assertRaisesRegex(ValueError, 'no exact invocation owner'):
                invocation.add_reference(member, unowned)
        result = lifecycle.plan_retirement([unowned])
        self.assertFalse(result['candidates'])
        self.assertTrue(result['unknown'])
        self.assertTrue(unowned.is_dir())

    def test_explicit_legacy_dependency_records_unknown_owner_and_preserves_consumer(self):
        with self.invocation() as invocation:
            member = invocation.create_directory('checks')
            unowned = member.parent / 'legacy-batch'
            unowned.mkdir()
            self.assertFalse(invocation.add_reference(member, unowned, allow_unknown=True))
        result = lifecycle.plan_retirement([invocation.path])
        self.assertFalse(result['candidates'])
        self.assertEqual(result['retained'][0]['references'], [str(unowned)])
        self.assertIn('unknown-dependency-owner:' + str(unowned), result['retained'][0]['reasons'])

    def test_failed_record_finalization_does_not_mask_original_error(self):
        invocation = self.invocation()
        original = RuntimeError('original operation failed')
        patcher = patch.object(invocation, '_save', side_effect=OSError('record write failed'))
        with self.assertRaises(RuntimeError) as caught:
            try:
                with invocation:
                    invocation.create_directory('checks')
                    patcher.start()
                    raise original
            finally:
                patcher.stop()
        self.assertIs(caught.exception, original)
        self.assertIn('Artifact lifecycle finalization also failed', original.__notes__[0])

    def test_member_replaced_at_same_path_is_unknown_even_with_same_contents(self):
        with self.invocation() as invocation:
            member = invocation.create_directory('checks')
            (member / 'result').write_bytes(b'original')
        held = member.with_name(member.name + '-original')
        member.rename(held)
        member.mkdir()
        (member / 'result').write_bytes(b'original')
        result = lifecycle.plan_retirement([invocation.path])
        self.assertFalse(result['candidates'])
        self.assertTrue(any('identity changed' in row['reason'] for row in result['unknown']))
        self.assertEqual((held / 'result').read_bytes(), b'original')

    def test_receipt_changed_or_outside_member_cannot_supply_pin(self):
        run, member, receipt = self.candidate()
        before = receipt.stat()
        replacement = b'{"fixture":null}'
        self.assertEqual(len(replacement), before.st_size)
        receipt.write_bytes(replacement)
        os.utime(receipt, ns=(before.st_atime_ns, before.st_mtime_ns))
        self.assertEqual(lifecycle._identity(receipt, directory=False),
                         json.loads(run.read_bytes())['members'][0]['receipt']['identity'])
        result = lifecycle.plan_retirement([run], keep_receipts={receipt: 'current'})
        self.assertFalse(result['candidates'])
        self.assertTrue(any('Artifact receipt changed' in row['reason'] for row in result['unknown']))
        with self.invocation() as invocation:
            checks = invocation.create_directory('checks')
            with self.assertRaisesRegex(ValueError, 'inside its owned'):
                invocation.bind_receipt(checks, self.root / 'outside')

    def test_legacy_receipt_preserves_local_hold_and_references_without_authorizing_pins(self):
        with self.invocation() as dependency:
            depended = dependency.create_directory('checks')
        with self.invocation() as unrelated:
            available = unrelated.create_directory('checks')
        with self.invocation() as legacy:
            old = legacy.create_directory('frozen-artifacts')
            receipt = old / 'build-input-receipt.json'
            receipt.write_bytes(b'{"legacy":true}')
            legacy.bind_receipt(old, receipt)
            legacy.add_reference(old, depended)
        # Simulate an original run written before receipt digests were recorded.
        record = json.loads(legacy.path.read_bytes())
        del record['members'][0]['receipt']['sha256']
        original = json.dumps(record).encode()
        legacy.path.write_bytes(original)
        current, other = self.candidate(), self.candidate()
        result = lifecycle.plan_retirement([legacy.path, dependency.path, unrelated.path, other[0]],
                                           keep_receipts={current[2]: 'current', receipt: 'previous-verified'})
        self.assertEqual(result['unknown'], [])
        self.assertEqual([row['path'] for row in result['candidates']], [str(available)])
        held = {row['path']: row for row in result['retained']}
        self.assertIn('legacy-receipt-no-content-proof', held[str(old)]['reasons'])
        self.assertIn('previous-verified', held[str(old)]['reasons'])
        self.assertIn('referenced-by-live-member:' + str(old), held[str(depended)]['reasons'])
        self.assertIn('current-and-previous-candidates-not-explicit', held[str(other[1])]['reasons'])
        self.assertEqual(held[str(old)]['runSha256'], hashlib.sha256(original).hexdigest())
        self.assertEqual(legacy.path.read_bytes(), original)

    def test_record_tamper_not_overwritten(self):
        invocation = self.invocation().__enter__()
        invocation.path.write_bytes(b'{"foreign":true}')
        with self.assertRaisesRegex(ValueError, 'changed outside its owner'):
            invocation.finish()
        self.assertEqual(invocation.path.read_bytes(), b'{"foreign":true}')

    def test_planner_reads_only_small_records_without_payload_hashing(self):
        with self.invocation() as invocation:
            member = invocation.create_directory('checks')
            payload = member / 'large-payload'
            payload.write_bytes(b'do not read contents')
        original = lifecycle.read_checked
        reads = []
        def read(path, root, **kwargs):
            reads.append(Path(path))
            self.assertEqual(Path(path).parent, self.target / lifecycle.REGISTRY)
            return original(path, root, **kwargs)
        with patch.object(lifecycle, 'read_checked', side_effect=read):
            result = lifecycle.plan_retirement([invocation.path])
        self.assertEqual(reads, [invocation.path])
        self.assertEqual(result['candidates'][0]['path'], str(member))
        self.assertTrue(payload.exists())

    def test_link_container_is_refused_without_touching_external_payload(self):
        with self.invocation() as invocation:
            external = Path(self.temporary.name) / 'outside'
            external.mkdir()
            (external / 'original').write_bytes(b'original')
            link = self.target / 'weftext-checks'
            if os.name == 'nt':
                created = subprocess.run(['cmd', '/c', 'mklink', '/J', str(link), str(external)],
                                         capture_output=True)
                if created.returncode:
                    self.skipTest('Cannot create fixture junction')
                self.addCleanup(lambda: os.rmdir(link))
            else:
                link.symlink_to(external, target_is_directory=True)
            with self.assertRaisesRegex(ValueError, 'link/reparse'):
                invocation.create_directory('checks')
            self.assertEqual((external / 'original').read_bytes(), b'original')
            self.assertEqual(list(external.iterdir()), [external / 'original'])


class LifecycleEventTests(unittest.TestCase):
    setUp = LifecycleTests.setUp
    invocation = LifecycleTests.invocation
    candidate = LifecycleTests.candidate
    explicit_candidates = LifecycleTests.explicit_candidates

    def checks(self, *, failed=False):
        invocation = self.invocation()
        try:
            with invocation:
                member = invocation.create_directory('checks')
                (member / 'payload').write_bytes(b'fixture')
                if failed:
                    raise RuntimeError('synthetic failed check')
        except RuntimeError:
            if not failed:
                raise
        return invocation.path, member

    def selection(self, run, member):
        plan = lifecycle.plan_retirement([run])
        return next(row for key in ('candidates', 'retained', 'retired')
                    for row in plan[key] if row['path'] == str(member))

    def result(self, selection, destination, *, operation='recycle', status='completed'):
        proof = Path(self.temporary.name) / f'native-{uuid.uuid4()}.json'
        snapshot = {'owner': 'synthetic-native-fixture', 'operation': operation,
                    'completed': True, 'path': selection['path'], 'destination': str(destination)}
        proof.write_text(json.dumps(snapshot), encoding='utf-8')
        return {'schema': lifecycle.NATIVE_RESULT_SCHEMA, 'operation': operation, 'status': status,
                **{key: selection[key] for key in ('run', 'runSha256', 'path', 'identity')},
                'fingerprint': 'a' * 64, 'bytes': 7, 'destination': str(destination),
                'nativeEvidence': {'path': str(proof), 'snapshot': snapshot}}

    def retire(self, run, member, *, operation='recycle'):
        selection = self.selection(run, member)
        destination = Path(self.temporary.name) / f'retired-{uuid.uuid4()}'
        member.rename(destination)  # Only a newly created synthetic fixture.
        result = self.result(selection, destination, operation=operation)
        event = lifecycle.record_disposition(selection, result)
        return selection, destination, result, event

    def test_failed_member_release_is_exact_and_does_not_rewrite_invocation(self):
        invocation = self.invocation()
        with self.assertRaises(RuntimeError):
            with invocation:
                released = invocation.create_directory('checks')
                held = invocation.create_directory('checks')
                raise RuntimeError('fixture')
        original = invocation.path.read_bytes()
        decision = lifecycle.record_retention_decision(invocation.path, released,
                    decision='resolved-failure', reason='Fixture failure resolved',
                    evidence=['Synthetic follow-up check recorded separately'])
        plan = lifecycle.plan_retirement([invocation.path])
        self.assertEqual([row['path'] for row in plan['candidates']], [str(released)])
        self.assertEqual([row['path'] for row in plan['retained']], [str(held)])
        self.assertEqual(invocation.path.read_bytes(), original)
        self.assertEqual(json.loads(decision.read_text())['releases'], ['invocation-failed'])

    def test_superseded_delivery_still_needs_pins_and_current_remains_held(self):
        current = self.candidate(retained='frozen-delivery')
        previous = self.candidate()
        lifecycle.record_retention_decision(current[0], current[1], decision='superseded',
                    reason='No longer a delivery', evidence=['Explicit synthetic owner decision'])
        without = lifecycle.plan_retirement([current[0]])
        self.assertFalse(without['candidates'])
        self.assertIn('current-and-previous-candidates-not-explicit', without['retained'][0]['reasons'])
        pinned = lifecycle.plan_retirement([current[0]], keep_receipts={
            current[2]: 'current', previous[2]: 'previous-verified'})
        self.assertFalse(pinned['candidates'])
        self.assertIn('current', pinned['retained'][0]['reasons'])
        alternate = self.explicit_candidates()
        released = lifecycle.plan_retirement([current[0]], keep_receipts=alternate)
        self.assertEqual([row['path'] for row in released['candidates']], [str(current[1])])

    def test_resolution_cannot_release_active_external_or_reference_holds(self):
        failed, dependency = self.checks(failed=True)
        lifecycle.record_retention_decision(failed, dependency, decision='resolved-failure',
                    reason='Known fixture failure resolved', evidence=['Synthetic evidence'])
        with self.invocation() as consumer:
            member = consumer.create_directory('checks')
            consumer.add_reference(member, dependency)
        self.assertFalse(lifecycle.plan_retirement([failed])['candidates'])
        active = self.invocation().__enter__()
        active_member = active.create_directory('checks')
        with self.assertRaisesRegex(ValueError, 'running invocation'):
            lifecycle.record_retention_decision(active.path, active_member,
                decision='resolved-failure', reason='Cannot waive active', evidence=['fixture'])
        active.finish()
        with self.invocation() as external:
            frozen = external.create_directory('frozen-artifacts')
            external.retain(frozen, 'frozen-delivery')
            external.retain(frozen, 'unknown-external-consumer')
        lifecycle.record_retention_decision(external.path, frozen, decision='superseded',
                    reason='Old frozen copy', evidence=['fixture'])
        plan = lifecycle.plan_retirement([external.path], keep_receipts=self.explicit_candidates())
        self.assertFalse(plan['candidates'])
        self.assertIn('unknown-external-consumer', plan['retained'][0]['reasons'])

    def test_release_requires_reason_evidence_and_a_known_soft_hold(self):
        run, member = self.checks()
        for decision in ('resolved-failure', 'superseded', 'ignore-unknown'):
            with self.assertRaises(ValueError):
                lifecycle.record_retention_decision(run, member, decision=decision,
                                                    reason='fixture', evidence=['fixture'])
        failed, member = self.checks(failed=True)
        with self.assertRaisesRegex(ValueError, 'explicit reason'):
            lifecycle.record_retention_decision(failed, member, decision='resolved-failure',
                                                reason='', evidence=[])

    def test_retired_missing_path_does_not_poison_next_plan_or_add_reference(self):
        run, member = self.checks()
        original = run.read_bytes()
        selection, destination, result, event = self.retire(run, member)
        retired = lifecycle.plan_retirement([run])
        self.assertFalse(retired['unknown'])
        self.assertFalse(retired['candidates'])
        self.assertEqual(retired['retired'][0]['disposition'], str(event))
        fresh, fresh_member = self.checks()
        self.assertEqual(lifecycle.plan_retirement([fresh])['candidates'][0]['path'], str(fresh_member))
        with self.invocation() as consumer:
            linked = consumer.create_directory('checks')
            self.assertTrue(consumer.add_reference(linked, fresh_member))
            with self.assertRaisesRegex(ValueError, 'no exact invocation owner'):
                consumer.add_reference(linked, member)
        self.assertEqual(run.read_bytes(), original)
        self.assertEqual((destination / 'payload').read_bytes(), b'fixture')

    def test_native_snapshot_is_immutable_even_if_original_receipt_later_changes(self):
        run, member = self.checks()
        selection, destination, result, event = self.retire(run, member, operation='handoff')
        original = event.read_bytes()
        Path(result['nativeEvidence']['path']).write_text('{"later":"receipt update"}', encoding='utf-8')
        self.assertFalse(lifecycle.plan_retirement([run])['unknown'])
        self.assertEqual(event.read_bytes(), original)
        self.assertEqual(json.loads(event.read_text())['nativeResult']['nativeEvidence']['snapshot'],
                         result['nativeEvidence']['snapshot'])

    def test_selected_dependency_stays_until_consumer_native_retirement_is_recorded(self):
        dependency_run, dependency = self.checks()
        with self.invocation() as consumer:
            member = consumer.create_directory('checks')
            consumer.add_reference(member, dependency)
        requested = [dependency_run, consumer.path]
        before = lifecycle.plan_retirement(requested)
        self.assertEqual([row['path'] for row in before['candidates']], [str(member)])
        self.assertIn('referenced-by-live-member:' + str(member), before['retained'][0]['reasons'])
        self.retire(consumer.path, member)
        after = lifecycle.plan_retirement(requested)
        self.assertFalse(after['unknown'])
        self.assertEqual([row['path'] for row in after['candidates']], [str(dependency)])

    def test_restore_appends_inverse_then_can_retire_again(self):
        run, member = self.checks()
        original = run.read_bytes()
        selection, destination, result, retired = self.retire(run, member)
        retired_bytes = retired.read_bytes()
        destination.rename(member)
        restored = lifecycle.record_disposition(selection, self.result(selection, member,
                        operation='restore'), previous=retired)
        plan = lifecycle.plan_retirement([run])
        self.assertFalse(plan['unknown'])
        self.assertEqual(plan['candidates'][0]['disposition'], str(restored))
        self.assertEqual(plan['candidates'][0]['lifecycleState'], 'restored')
        self.assertEqual(retired.read_bytes(), retired_bytes)
        self.assertEqual(run.read_bytes(), original)
        second = self.retire(run, member)
        self.assertEqual(json.loads(second[3].read_text())['previous'], str(restored))
        self.assertFalse(lifecycle.plan_retirement([run])['unknown'])

    def test_new_object_at_retired_original_path_is_unknown(self):
        run, member = self.checks()
        self.retire(run, member)
        member.mkdir()
        (member / 'payload').write_bytes(b'fixture')
        fresh, _ = self.checks()
        plan = lifecycle.plan_retirement([run, fresh])
        self.assertFalse(plan['candidates'])
        self.assertTrue(any('unrecorded object' in row['reason'] for row in plan['unknown']))
        self.assertTrue(member.exists())

    def test_partial_unknown_and_wrong_operation_never_publish_disposition(self):
        run, member = self.checks()
        selection = self.selection(run, member)
        destination = Path(self.temporary.name) / 'moved-fixture'
        member.rename(destination)
        for state in ('partial', 'unknown', 'failed'):
            with self.assertRaisesRegex(ValueError, 'exact, completed'):
                lifecycle.record_disposition(selection, self.result(selection, destination, status=state))
        invalid = self.result(selection, destination, operation='delete')
        with self.assertRaises(ValueError):
            lifecycle.record_disposition(selection, invalid)
        expanded = self.result(selection, destination)
        expanded['permanentDeleteFallback'] = True
        with self.assertRaises(ValueError):
            lifecycle.record_disposition(selection, expanded)
        self.assertFalse((self.target / lifecycle.REGISTRY / lifecycle.EVENTS).exists())
        self.assertTrue(lifecycle.plan_retirement([run])['unknown'])

    def test_retire_rejects_present_source_missing_or_wrong_destination(self):
        run, member = self.checks()
        selection = self.selection(run, member)
        with self.assertRaisesRegex(ValueError, 'original path is now absent'):
            lifecycle.record_disposition(selection, self.result(selection, member))
        destination = Path(self.temporary.name) / 'actual-destination'
        member.rename(destination)
        with self.assertRaises(FileNotFoundError):
            lifecycle.record_disposition(selection, self.result(selection, destination / 'missing'))
        wrong = Path(self.temporary.name) / 'different-object'
        wrong.mkdir()
        with self.assertRaisesRegex(ValueError, 'original directory identity'):
            lifecycle.record_disposition(selection, self.result(selection, wrong))

    def test_changed_native_evidence_and_stale_selection_are_refused(self):
        run, member = self.checks()
        selection = self.selection(run, member)
        destination = Path(self.temporary.name) / 'moved'
        member.rename(destination)
        result = self.result(selection, destination)
        Path(result['nativeEvidence']['path']).write_text('{"completed":false}', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'Native evidence changed'):
            lifecycle.record_disposition(selection, result)
        stale = dict(selection, runSha256='0' * 64)
        with self.assertRaisesRegex(ValueError, 'selection binding changed'):
            lifecycle.record_disposition(stale, self.result(stale, destination))

    def test_restore_requires_previous_retired_event_and_same_fingerprint(self):
        run, member = self.checks()
        selection = self.selection(run, member)
        with self.assertRaisesRegex(ValueError, 'previous retired event'):
            lifecycle.record_disposition(selection, self.result(selection, member, operation='restore'))
        selection, destination, result, event = self.retire(run, member)
        destination.rename(member)
        with self.assertRaisesRegex(ValueError, 'current exact event'):
            lifecycle.record_disposition(selection, self.result(selection, member, operation='restore'))
        changed = self.result(selection, member, operation='restore')
        changed['fingerprint'] = 'b' * 64
        with self.assertRaisesRegex(ValueError, 'fingerprint or bytes'):
            lifecycle.record_disposition(selection, changed, previous=event)

    def test_unknown_disconnected_forked_or_changed_events_hold_entire_target(self):
        for corruption in ('unknown', 'disconnected', 'forked', 'snapshot'):
            with self.subTest(corruption=corruption):
                # Separate target per corruption keeps each refusal independently meaningful.
                self.target = Path(self.temporary.name) / corruption
                run, member = self.checks()
                selection, destination, result, event = self.retire(run, member)
                data = json.loads(event.read_text())
                if corruption == 'unknown':
                    (event.parent / f'{uuid.uuid4()}.json').write_text('{}', encoding='utf-8')
                elif corruption == 'disconnected':
                    data['previous'] = str(event.parent / f'{uuid.uuid4()}.json')
                    event.write_text(json.dumps(data), encoding='utf-8')
                elif corruption == 'forked':
                    data['eventId'] = str(uuid.uuid4())
                    (event.parent / (data['eventId'] + '.json')).write_text(json.dumps(data), encoding='utf-8')
                else:
                    data['nativeResult']['nativeEvidence']['snapshot']['completed'] = False
                    event.write_text(json.dumps(data), encoding='utf-8')
                fresh, _ = self.checks()
                plan = lifecycle.plan_retirement([fresh])
                self.assertTrue(plan['unknown'])
                self.assertFalse(plan['candidates'])

    def test_validate_selection_returns_verified_roots_and_refuses_retired_or_stale(self):
        run, member = self.checks()
        selection = self.selection(run, member)
        fresh = lifecycle.validate_selection(selection)
        self.assertEqual(fresh['sourceRoot'], str(self.root))
        self.assertEqual(fresh['targetRoot'], str(self.target))
        self.retire(run, member)
        with self.assertRaisesRegex(ValueError, 'lifecycle state differs'):
            lifecycle.validate_selection(selection)
        self.assertEqual(lifecycle.validate_selection(selection, state='retired')['lifecycleState'], 'retired')
        stale = dict(selection, runSha256='0' * 64)
        with self.assertRaisesRegex(ValueError, 'selection binding changed'):
            lifecycle.validate_selection(stale, state='retired')

    @unittest.skipUnless(os.name == 'nt', 'Windows host path alias semantics')
    def test_windows_case_alias_reference_and_duplicate_owner_cannot_escape_holds(self):
        run, dependency = self.checks()
        with self.invocation() as consumer:
            member = consumer.create_directory('checks')
            self.assertTrue(consumer.add_reference(member, Path(str(dependency).upper())))
        plan = lifecycle.plan_retirement([run, consumer.path])
        self.assertEqual([row['path'] for row in plan['candidates']], [str(member)])
        dependency_selection = next(row for row in plan['retained'] if row['path'] == str(dependency))
        duplicate = json.loads(consumer.path.read_text())
        copied = json.loads(run.read_text())['members'][0]
        copied['path'] = copied['path'].upper()
        duplicate['members'].append(copied)
        consumer.path.write_text(json.dumps(duplicate), encoding='utf-8')
        self.assertFalse(lifecycle.plan_retirement([run, consumer.path])['candidates'])
        with self.assertRaisesRegex(ValueError, 'single exact invocation owner'):
            lifecycle.validate_selection(dependency_selection)


if __name__ == '__main__':
    unittest.main()
