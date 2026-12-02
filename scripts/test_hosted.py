"""Real hosted HTTP boundaries against owned disposable libraries; no desktop input."""
from _http_test_suite import run_http_suite
from _hosted_fixture import HostedFixture, uid
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import uuid
import time
from concurrent.futures import ThreadPoolExecutor
from owned_worker_observer import (OwnedWorkerObservation, event_time_ns, timed_call,
                                   freeze_policy_revocation, apply_inflight_revocation,
                                   verify_revocation_delivery)

class Hosted(unittest.TestCase, HostedFixture):
    def __init__(self, methodName='runTest', *, executable):
        super().__init__(methodName)
        self.executable = Path(executable).resolve(strict=True)
        self.server = None
        self._ordered_drafts = {}

    @classmethod
    def setUpClass(cls):
        cls.evidence = Path(tempfile.mkdtemp(prefix='weftext-hosted-'))
        print('Hosted evidence:', cls.evidence, flush=True)

    def setUp(self):
        self.initialize(self.executable, self.evidence / self._testMethodName)
        self.addCleanup(self.close)
        self.seed()

    def test_device_reminder_capabilities_are_absent_from_hosted_routes(self):
        device = self.data / 'device-state'
        def records():
            return {str(path.relative_to(device)): path.read_bytes() for path in device.rglob('*') if path.is_file()}
        before = records()
        owner = {'workspaceId':uid(),'nodeId':uid()}
        routes = {
            'settings':{}, 'inspect':{'sessionId':uid()},
            'library':{'action':'enable','root':str(self.root),'expectedRevision':0,'mutationId':uid()},
            'subscription':{'root':str(self.root),'owner':owner,'reminderId':uid(),'enabled':True,'expectedRevision':0,'mutationId':uid()},
            'status':{'executionKey':'a'*64}, 'records':{'after':None},
            'schedule':{'cursor':None}, 'open':{'executionKey':'a'*64}, 'handle':{'executionKey':'a'*64},
            'activation':{'activationKey':uid()}, 'activation/open':{'activationKey':uid(),'owner':owner},
        }
        for actor in ['alice','reader']:
            for route, body in routes.items():
                with self.subTest(actor=actor,route=route):
                    code, result, _ = self.server.call('/api/reminders/'+route,body,self.tokens[actor])
                    self.assertEqual(code,404,result)
                    self.assertEqual(records(),before)

    def test_repeated_close_releases_sessions_without_discarding_personal_drafts(self):
        original = self.open()
        retained = original['source'] + '\n个人恢复稿 😀\n'
        self.call('draft', {'inputId': str(uuid.uuid4()), 'baseId': original['baseId'], 'inputRevision': 1, 'sessionId': original['sessionId'], 'source': retained})
        for _ in range(40):
            opened = self.open()
            self.call('session/keepalive', {'sessionId': opened['sessionId']}, 'bob', 410)
            self.call('close', {'sessionId': opened['sessionId']}, 'bob', 410)
            self.call('session/keepalive', {'sessionId': opened['sessionId']})
            self.call('close', {'sessionId': opened['sessionId']})
        self.call('close', {'sessionId': original['sessionId']})
        expired = self.call('session/keepalive', {'sessionId': original['sessionId']}, status=410)
        self.assertEqual(expired['error']['code'], 'sessionExpired')
        reopened = self.open()
        self.assertEqual(reopened['recoveredDraft'], retained)
        self.assertEqual(reopened['source'], original['source'])

    def test_boundary_and_hidden_existence(self):
        self.call('me',actor='unknown',status=401)
        self.call('me',headers={'Origin':'https://foreign.invalid'},status=403)
        self.call('me',headers={'Host':'foreign.invalid'},status=403)
        self.call('admin/policy',actor='alice',status=401)
        files=self.call('documents',actor='bob')['documents']
        self.assertEqual({r['resource'] for r in files},{'Shared','Other'})
        no=self.call('open',{'resource':'NotThere'},'bob',404)
        hidden=self.call('open',{'resource':'Secret'},'bob',404)
        self.assertEqual(no,hidden)
        self.assertEqual(self.call('search',{'text':'HIDDEN_PAYLOAD'},'bob')['rows'],[])
        self.assertNotIn(str(self.root),json.dumps(files))
        for route in ['/api/open','/api/recovery','/api/library/open','/api/export/prepare','/api/knowledge/annotations','/api/recognition/open','/api/operations/status','/api/operations/settle','/index.html', '/api/sync/binding', '/api/sync/enable', '/api/sync/status', '/api/sync/publish', '/api/sync/receive', '/api/sync/export', '/api/sync/file', '/api/sync/cancel-prepared', '/api/sync/operation']:
            code,body,_=self.server.call(route,{} if route.startswith('/api/') else None,self.tokens['alice'])
            self.assertEqual(code,404,(route,body))

    def test_read_does_not_grant_write_history_download_or_other_sessions(self):
        a=self.open();r=self.open(actor='reader')
        self.save(r,r['source']+'unauthorized','reader',404)
        self.call('history',{'sessionId':r['sessionId']},'reader',404)
        self.call('download/prepare',{'resource':'Shared'},'reader',404)
        self.call('draft',{'inputId': str(uuid.uuid4()), 'baseId': a['baseId'], 'inputRevision': 1, 'sessionId':a['sessionId'],'source':'stolen'},'bob',410)
        self.call('preview',{'sessionId':a['sessionId'],'source':'stolen'},'bob',410)

    def test_concurrent_writers_keep_both_drafts_and_unrelated_document(self):
        a=self.open();b=self.open(actor='bob');other=self.open('Other','bob')
        self.call('draft',{'inputId': str(uuid.uuid4()), 'baseId': a['baseId'], 'inputRevision': 1, 'sessionId':a['sessionId'],'source':a['source']+'ALICE_DRAFT'})
        self.call('draft',{'inputId': str(uuid.uuid4()), 'baseId': b['baseId'], 'inputRevision': 1, 'sessionId':b['sessionId'],'source':b['source']+'BOB_DRAFT'},'bob')
        receipt,req=self.save(a,a['source']+'ALICE_SAVED')
        self.assertEqual(receipt,self.call('save',req))
        conflict, _ = self.save(b,b['source']+'BOB_CONFLICT','bob',409)
        self.assertEqual(conflict['error']['code'], 'conflict')
        unrelated, _ = self.save(other,other['source']+'UNRELATED_OK','bob')
        self.assertEqual(unrelated['status'], 'committed')
        self.assertEqual((self.root/'Other/Other.typ').read_text('utf-8'), other['source']+'UNRELATED_OK')
        current=(self.root/'Shared/Shared.typ').read_text('utf-8')
        self.assertEqual(current,a['source']+'ALICE_SAVED')
        recovered=self.open(actor='bob')
        self.assertEqual(recovered['source'], current)
        self.assertEqual(recovered['recoveredDraft'], b['source']+'BOB_CONFLICT')
        self.assertEqual(recovered['recoveredDraftBaseSource'], b['source'])
        self.assertTrue(recovered['recoveredDraftConflict'])
        self.assertNotIn('ALICE_DRAFT',json.dumps(recovered))
        merged=recovered['source']+'\nBOB_MERGED'
        self.call('draft/resolve',{'sessionId':recovered['sessionId'],'source':merged},'bob')
        self.save(recovered,merged,'bob')
        self.assertIn('ALICE_SAVED',(self.root/'Shared/Shared.typ').read_text('utf-8'))

    def test_retries_status_actor_namespace_and_restart(self):
        a=self.open();b=self.open(actor='bob');op=uid()
        saved,req=self.save(a,a['source']+'saved',op=op)
        other_op=self.call('operation',{'resource':'Shared','operationId':op},'bob')
        self.assertEqual(other_op['status'],'notRegistered')
        conflict, _ = self.save(b,b['source']+'conflict','bob',409,op)
        self.assertEqual(conflict['error']['code'], 'conflict')
        changed = self.call('save',{**req,'source':req['source']+'changed'},status=409)
        self.assertEqual(changed['error']['code'], 'operationConflict')
        self.server.close();self.start()
        self.assertEqual(self.call('operation',{'resource':'Shared','operationId':op}),saved)
        self.assertEqual(self.call('operation',{'resource':'Shared','operationId':op},'bob')['status'],'notCommitted')
        reopened=self.open(actor='bob');self.assertIn('conflict',reopened['recoveredDraft'])

    def test_history_authorized_without_other_users_drafts(self):
        a=self.open();b=self.open(actor='bob')
        self.call('draft',{'inputId': str(uuid.uuid4()), 'baseId': b['baseId'], 'inputRevision': 1, 'sessionId':b['sessionId'],'source':b['source']+'BOB_PRIVATE'},'bob')
        self.save(a,a['source']+'saved history')
        history=self.call('history',{'sessionId':a['sessionId']})
        self.assertNotIn('BOB_PRIVATE',json.dumps(history));self.assertNotIn(str(self.root),json.dumps(history))
        version=next(v for v in history['versions'] if v['status']=='available')
        self.assertIsInstance(self.call('history/read',{'sessionId':a['sessionId'],'versionId':version['versionId']})['source'],str)
        self.policy(lambda u:u['alice']['grants']['Shared'].update(history=False))
        a=self.open();self.call('history/read',{'sessionId':a['sessionId'],'versionId':version['versionId']},status=404)

    def test_frozen_download_same_bytes_and_revocation_every_chunk(self):
        a=self.open();body=a['source']+'X'*150000
        self.save(a,body)
        ticket=self.call('download/prepare',{'resource':'Shared'})
        self.call('download/chunk',{'ticket':ticket['ticket'],'offset':0},'bob',404)
        first=self.call('download/chunk',{'ticket':ticket['ticket'],'offset':0})
        b=self.open(actor='bob');self.save(b,b['source']+'later','bob')
        chunks=[first]+[self.call('download/chunk',{'ticket':ticket['ticket'],'offset':i}) for i in range(65536,ticket['length'],65536)]
        self.assertEqual(hashlib.sha256(b''.join(chunks)).hexdigest(),ticket['sha256'])
        self.policy(lambda u:u['alice']['grants']['Shared'].update(download=False))
        self.call('download/chunk',{'ticket':ticket['ticket'],'offset':65536},status=404)
        self.policy(lambda u:u['alice']['grants']['Shared'].update(download=True))
        self.call('download/chunk',{'ticket':ticket['ticket'],'offset':0},status=404)

    def test_revoke_survives_restart_and_unrelated_actor_can_save(self):
        a=self.open();b=self.open(actor='bob')
        before=self.call('me',actor='bob')['generation']
        self.policy(lambda u:u['alice'].update(enabled=False))
        self.call('me',status=401)
        self.save(b,b['source']+'continued','bob')
        self.assertEqual(self.call('me',actor='bob')['generation'],before)
        self.server.close();self.start()
        self.call('me',status=401)
        self.assertIn('continued',self.open(actor='bob')['source'])

    def test_frozen_compiler_never_fills_missing_or_hidden_inputs(self):
        a=self.open(actor='bob')
        allowed=self.call('preview',{'sessionId':a['sessionId'],'source':'= 中文预览\n正文😀'},'bob')
        self.assertTrue(allowed['ok'],allowed)
        self.assertIn('正文',allowed['html'])
        for source in ['#read("../Secret/Secret.typ")','#include "../Secret/Secret.typ"',f'#read("/{self.root.as_posix()}/Secret/Secret.typ")']:
            rendered=self.call('preview',{'sessionId':a['sessionId'],'source':source},'bob')
            self.assertFalse(rendered['ok']);self.assertNotIn('HIDDEN_PAYLOAD',json.dumps(rendered))
            self.assertNotIn(str(self.root),json.dumps(rendered))

    def test_explicit_dependency_authorization_before_read(self):
        # New configured inputs become active only on an operator restart.
        self.server.close();self.config['files']['Shared']['inputs']=['Secret'];self.start()
        a=self.open(actor='bob')
        self.call('preview',{'sessionId':a['sessionId'],'source':'ordinary'},'bob',404)
        a=self.open()
        rendered=self.call('preview',{'sessionId':a['sessionId'],'source':'#read("../Secret/Secret.typ")'})
        self.assertTrue(rendered['ok']);self.assertIn('HIDDEN',rendered['html'])

    def test_unknown_request_is_fenced_before_a_new_proposal(self):
        a=self.open();op=uid()
        self.assertEqual(self.call('operation',{'resource':'Shared','operationId':op})['status'],'notRegistered')
        self.assertEqual(self.call('operation/settle',{'resource':'Shared','operationId':op})['status'],'cancelled')
        cancelled, _ = self.save(a,a['source']+'late original',status=409,op=op)
        self.assertEqual(cancelled['error']['code'], 'operationCancelled')
        self.assertNotIn('late original',(self.root/'Shared/Shared.typ').read_text('utf-8'))
        result,req=self.save(a,a['source']+'new explicit proposal')
        self.assertEqual(self.call('operation/settle',{'resource':'Shared','operationId':req['operationId']}),result)

    def test_inflight_preview_rechecks_revocation_before_delivery(self):
        a=self.open()
        target = ('alice', 'enabled')
        policy_request = freeze_policy_revocation(self.call('admin/policy', actor='admin'), target)
        deadline = time.monotonic() + 30
        with ThreadPoolExecutor(max_workers=1) as pool:
            with OwnedWorkerObservation(self.server.owner) as observation:
                self.assertLess(time.monotonic(), deadline, 'Original request/mutation budget exhausted')
                submitted = event_time_ns()
                pending = pool.submit(timed_call, self.server.call, '/api/hosted/preview', {'sessionId':a['sessionId'],'source':'#for i in range(20000) [delayed preview paragraph #parbreak()]'}, self.tokens['alice'])
                worker = observation.wait(pending, deadline=deadline)
                observation.assert_inflight(pending)
                self.assertLess(time.monotonic(), deadline, 'Original request/mutation budget exhausted before change')
                mutation = apply_inflight_revocation(observation, pending, policy_request,
                    lambda update: self.call('admin/policy', update, 'admin'), deadline)
                (code, body, _), completed = pending.result(timeout=max(0, deadline-time.monotonic()))
        self.assertLess(time.monotonic(), deadline, 'Original request/mutation budget exhausted before readback')
        readback = self.call('admin/policy', actor='admin')
        self.assertLess(time.monotonic(), deadline, 'Original request/mutation budget exhausted during readback')
        trace = {'submittedMonotonicNs': submitted, 'worker': worker,
                 **mutation, 'requestCompletedMonotonicNs': completed,
                 'policyReadbackGeneration': readback.get('generation'),
                 'targetAuthorizationAfter': readback['users']['alice']['enabled'],
                 'status': code, 'errorCode': body.get('error', {}).get('code'),
                 'explanationKey': body.get('error', {}).get('explanation', {}).get('key')}
        with (self.folder/'preview-revocation-inflight.json').open('x', encoding='utf-8') as evidence:
            evidence.write(json.dumps(trace, ensure_ascii=False, indent=2))
        verify_revocation_delivery(policy_request, target, readback, trace, body,
                                   (401, 'authentication', 'error.api.hosted.authenticationExpired', 'html'))


if __name__ == '__main__':
    raise SystemExit(run_http_suite(Hosted))
