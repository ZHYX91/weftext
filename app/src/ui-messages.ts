// Generated from assets/ui-messages.json. Run node scripts/generate_ui_messages.mjs.
export type MessageKey = keyof MessageParamsMap;
export interface MessageParamsMap {
  "home.captureCheckpoint": {  };
  "home.title": {  };
  "home.captureInbox": {  };
  "home.reviews": {  };
  "home.loading": {  };
  "home.emptyInbox": {  };
  "home.emptyReviews": {  };
  "home.reviewPartial": {  };
  "home.more": {  };
  "home.refresh": {  };
  "librarySearch.title": {  };
  "librarySearch.more": {  };
  "librarySearch.run": {  };
  "librarySearch.query": {  };
  "librarySearch.searching": {  };
  "librarySearch.partial": {  };
  "librarySearch.heading": {  };
  "librarySearch.body": {  };
  "librarySearch.field": {  };
  "librarySearch.annotation": {  };
  "librarySearch.noteTitle": {  };
  "librarySearch.link": {  };
  "librarySearch.quote": {  };
  "workspaceViews.currentDocumentGraph": {  };
  "workspaceViews.parentFolder": {  };
  "heading.waitForCurrentProjection": {  };
  "heading.openDocumentForOutline": {  };
  "heading.outlineBasisChanged": {  };
  "heading.generatedItemSourceUnavailable": {  };
  "heading.outlineMatchCount": { p0: number };
  "heading.outlineEntrySummary": { p0: string; p1: number; p2: number };
  "heading.searchOutline": {  };
  "heading.outlineSearchPlaceholder": {  };
  "heading.outlineSearchKeys": {  };
  "heading.itemNotVisibleInReading": {  };
  "workPanel.cancelled": {  };
  "workActivity.details": {  };
  "workActivity.originalUnavailable": {  };
  "navigationLayout.restorePaneWidths": {  };
  "workspaceDock.leftSidebar": {  };
  "workspaceDock.rightSidebar": {  };
  "workspaceDock.viewActions": {  };
  "workspaceDock.collapseGroup": {  };
  "workspaceDock.expandGroup": {  };
  "workspaceDock.maximizeGroup": {  };
  "workspaceDock.restoreGroups": {  };
  "workspaceDock.hideView": {  };
  "workspaceDock.moveLeft": {  };
  "workspaceDock.moveRight": {  };
  "workspaceDock.splitAbove": {  };
  "workspaceDock.splitBelow": {  };
  "workspaceDock.previousGroup": {  };
  "workspaceDock.nextGroup": {  };
  "workspaceDock.mergePrevious": {  };
  "workspaceDock.mergeNext": {  };
  "workspaceDock.resetLayout": {  };
  "workspaceDock.waitComposition": {  };
  "workspaceDock.emptySide": {  };
  "workspaceDock.groupResize": {  };
  "workspaceDock.resizeHint": {  };
  "workPanel.label": {  };
  "workPanel.problems": {  };
  "workPanel.tasks": {  };
  "workPanel.results": {  };
  "workPanel.collapse": {  };
  "workPanel.expand": {  };
  "workPanel.resize": {  };
  "workPanel.resizeHint": {  };
  "workPanel.height": { p0: number };
  "workPanel.status": { p0: number; p1: number; p2: number };
  "workPanel.tabCount": { p0: string; p1: number };
  "workPanel.problemsEmpty": {  };
  "workPanel.tasksEmpty": {  };
  "workPanel.resultsEmpty": {  };
  "workPanel.running": {  };
  "workPanel.waiting": {  };
  "workPanel.failed": {  };
  "workPanel.succeeded": {  };
  "workPanel.error": {  };
  "workPanel.warning": {  };
  "workPanel.info": {  };
  "workPanel.progress": { p0: number };
  "workPanel.preferenceUnavailable": {  };
  "heading.outlineList": {  };
  "heading.mindMap": {  };
  "heading.headingsAndCaptions": {  };
  "heading.headingsOnly": {  };
  "heading.captionsOnly": {  };
  "heading.itemKindHeading": {  };
  "heading.itemKindFigure": {  };
  "heading.itemKindTable": {  };
  "heading.itemKindEquation": {  };
  "heading.itemKindCode": {  };
  "heading.itemKindCaption": {  };
  "numberingPanel.effectiveSettings": {  };
  "numberingPanel.followNativeDocument": {  };
  "numberingPanel.personalDefaultShown": {  };
  "numberingPanel.personalDefaultHidden": {  };
  "nodeContents.childNodes": {  };
  "nodeContents.album": {  };
  "nodeContents.files": {  };
  "nodeContents.emptySection": {  };
  "nodeContents.showMore": {  };
  "nodeContents.resourceUnavailable": {  };
  "nodeContents.readOnlyResource": {  };
  "inventory.resourceNotListed": {  };
  "inventory.resourceReadChanged": {  };
  "inventory.resourceVersionChanged": {  };
  "timeline.details": {  };
  "timeline.scope": {  };
  "timeline.retry": {  };
  "workspaceViews.files": {  };
  "workspaceViews.nodes": {  };
  "workspaceViews.outline": {  };
  "workspaceViews.timeline": {  };
  "workspaceViews.search": {  };
  "workspaceViews.calendar": {  };
  "workspaceViews.people": {  };
  "workspaceViews.followDocument": {  };
  "workspaceViews.pinnedFolder": {  };
  "workspaceViews.chooseNode": {  };
  "workspaceViews.extensionsPending": {  };
  "workspaceViews.nodeGraph": {  };
  "workspaceViews.refresh": {  };
  "workspaceViews.openResource": {  };
  "workspaceViews.nodeSearch": {  };
  "workspaceViews.resourceScope": {  };
  "app.title": {  };
  "app.hostedTitle": {  };
  "locale.label": {  };
  "locale.zhCN": {  };
  "locale.enUS": {  };
  "locale.unsaved": {  };
  "locale.unavailable": {  };
  "locale.catalogUnavailable": {  };
  "locale.reloadSaved": {  };
  "common.save": {  };
  "common.cancel": {  };
  "common.close": {  };
  "common.retry": {  };
  "common.open": {  };
  "common.unknown": {  };
  "common.unavailable": {  };
  "common.originalDiagnostic": {  };
  "common.operation": { operationId: string };
  "desktop.library": {  };
  "desktop.capture": {  };
  "desktop.showLibrary": {  };
  "desktop.exit": {  };
  "desktop.resident": {  };
  "desktop.loginStartup": {  };
  "desktop.openInterface": {  };
  "desktop.unsavedClose": {  };
  "desktop.waitingForInput": {  };
  "desktop.startupDisabled": {  };
  "capture.title": {  };
  "capture.body": {  };
  "capture.target": {  };
  "capture.saveClose": {  };
  "capture.saveNext": {  };
  "capture.openNote": {  };
  "capture.saved": {  };
  "capture.persisting": {  };
  "capture.pending": {  };
  "reminder.label": {  };
  "reminder.activationTitle": {  };
  "reminder.activationEmpty": {  };
  "reminder.activationLimited": {  };
  "reminder.activationTask": { p0: number };
  "reminder.hostStatus": {  };
  "reminder.hostStatusLoading": {  };
  "reminder.hostStatusUnavailable": {  };
  "reminder.desktopInactive": {  };
  "reminder.notificationUnavailable": {  };
  "reminder.notificationUnknown": {  };
  "reminder.notificationEnabled": {  };
  "reminder.notificationDisabledForApplication": {  };
  "reminder.notificationDisabledForUser": {  };
  "reminder.notificationDisabledByPolicy": {  };
  "reminder.notificationDisabledByManifest": {  };
  "reminder.schedulingInactive": {  };
  "reminder.schedulingRunning": {  };
  "reminder.schedulingPaused": {  };
  "reminder.schedulingRestricted": {  };
  "reminder.schedulingStopping": {  };
  "reminder.scanIncomplete": {  };
  "reminder.scopeIssues": { count: number };
  "reminder.absolute": {  };
  "reminder.beforeDue": {  };
  "reminder.dueDay": {  };
  "reminder.enabledDevice": {  };
  "reminder.submitted": {  };
  "reminder.submissionStartedAt": { at: string };
  "reminder.submissionReturnedAt": { at: string };
  "reminder.submissionElapsed": { nanoseconds: string };
  "reminder.submissionReturnedSuccess": {  };
  "reminder.submissionReturnedFailure": { hresult: number };
  "reminder.submissionObservationMissing": {  };
  "reminder.ledgerConfirmedAt": { at: string };
  "reminder.unknown": {  };
  "reminder.unavailable": {  };
  "reminder.missed": { count: number };
  "editor.source": {  };
  "editor.revealedSource": {  };
  "editor.search": {  };
  "editor.replace": {  };
  "error.request": { status: number };
  "error.resourceRead": {  };
  "cli.description": {  };
  "cli.requestRetained": { path: string; operationId: string };
  "cli.complete": {  };
  "cli.partial": {  };
  "cli.unknown": { operationId: string; path: string };
  "cli.error": { code: string };
  "cli.deliveryFailed": { operationId: string; path: string };
  "cli.requestFileRequired": {  };
  "cli.invalidInput": {  };
  "cli.invalidEndpoint": {  };
  "cli.credentialsRequired": {  };
  "cli.requestConflict": {  };
  "cli.unsupported": {  };
  "cli.outputExists": { path: string };
  "cli.helpCommands": {  };
  "cli.usageHeading": {  };
  "cli.commandsHeading": {  };
  "cli.optionsHeading": {  };
  "cli.argumentsHeading": {  };
  "cli.invalidArguments": {  };
  "cli.helpFlag": {  };
  "cli.versionFlag": {  };
  "reminder.id": {  };
  "reminder.at": {  };
  "reminder.beforeSeconds": {  };
  "reminder.clock": {  };
  "reminder.fraction": {  };
  "reminder.zone": {  };
  "reminder.zoneVersion": {  };
  "reminder.fold": {  };
  "reminder.foldNone": {  };
  "reminder.foldEarlier": {  };
  "reminder.foldLater": {  };
  "reminder.minuteHelper": {  };
  "reminder.saveFirst": {  };
  "reminder.libraryEnabled": {  };
  "reminder.enable": {  };
  "reminder.disable": {  };
  "reminder.handled": {  };
  "reminder.handle": {  };
  "reminder.cancelled": {  };
  "reminder.upcoming": {  };
  "reminder.due": {  };
  "reminder.retryOriginal": {  };
  "reminder.pendingResult": {  };
  "reminder.settingsPending": {  };
  "reminder.refresh": {  };
  "reminder.help": {  };
  "reminder.invalidInput": {  };
  "reminder.mode": {  };
  "reminder.minutes": {  };
  "reminder.discardPending": {  };
  "reminder.pendingDiscardHelp": {  };
  "reminder.offset": {  };
  "reminder.exactValue": {  };
  "reminder.overview": {  };
  "reminder.more": {  };
  "reminder.noDeliveryRecords": {  };
  "reminder.openTask": {  };
  "heading.readOnlyStructure": {  };
  "heading.refreshNativeHeadings": {  };
  "heading.wholeDocument": {  };
  "heading.selectedSubtree": {  };
  "heading.displayDepth": {  };
  "heading.allLevels": {  };
  "heading.oneLevel": {  };
  "heading.twoLevels": {  };
  "heading.threeLevels": {  };
  "heading.sixLevels": {  };
  "heading.expandAll": {  };
  "heading.searchHeadings": {  };
  "heading.searchPlaceholder": {  };
  "heading.find": {  };
  "heading.previousMatch": {  };
  "heading.nextMatch": {  };
  "heading.matchCount": { p0: number };
  "heading.scopeSummary": { p0: string; p1: number };
  "heading.subtree": { p0: string };
  "heading.unconfirmedCoverage": {  };
  "heading.truncated": {  };
  "heading.canvasLimit": { p0: number };
  "heading.rootDescendants": { p0: number };
  "heading.levelAndDescendants": { p0: number; p1: number; p2: number };
  "heading.goToHeading": {  };
  "heading.generatedNoAuthorAddress": {  };
  "heading.navigateExactNativeRange": {  };
  "heading.documentRoot": {  };
  "heading.edgeLabel": { p0: string; p1: string };
  "heading.layoutOnly": {  };
  "heading.itemSummary": { p0: string; p1: string; p2: number; p3: number };
  "heading.expandBranch": {  };
  "heading.collapseBranch": {  };
  "heading.goTo": {  };
  "everyday.searchWithin": { p0: string };
  "everyday.searchKeyboardHint": {  };
  "everyday.noMatches": {  };
  "graph.title": {  };
  "graph.refreshAuthorizedSnapshot": {  };
  "graph.scope": {  };
  "graph.localScope": {  };
  "graph.libraryScope": {  };
  "graph.direction": {  };
  "graph.bothDirections": {  };
  "graph.outgoing": {  };
  "graph.incoming": {  };
  "graph.neighborhoodDepth": {  };
  "graph.relationshipType": {  };
  "graph.allRelationships": {  };
  "graph.directoryGroup": {  };
  "graph.allDirectories": {  };
  "graph.layout": {  };
  "graph.generalLayout": {  };
  "graph.hierarchicalLayout": {  };
  "graph.familyLayout": {  };
  "graph.clearFilters": {  };
  "graph.tagCondition": {  };
  "graph.tagMatchMode": {  };
  "graph.includeDescendants": {  };
  "graph.exactDirectTag": {  };
  "graph.clearTagCondition": {  };
  "graph.tagTreeUnavailable": {  };
  "graph.tagTreeUnauthorizedOrIncomplete": {  };
  "graph.libraryDirectionHint": {  };
  "graph.tagConditionUnconfirmed": {  };
  "graph.partialTagMembers": {  };
  "graph.scopeSummary": { p0: string; p1: number; p2: number };
  "graph.localNeighborhood": { p0: number; p1: string };
  "graph.expansionCount": { p0: number };
  "graph.authorizedScope": {  };
  "graph.partialSourceCoverage": {  };
  "graph.truncatedRead": {  };
  "graph.searchAria": {  };
  "graph.searchPlaceholder": {  };
  "graph.locateNode": { p0: string };
  "graph.noMatchesInScope": {  };
  "graph.cycleUsesGeneralLayout": {  };
  "graph.canvasLimit": { p0: number; p1: number };
  "graph.derivedReverseSuffix": {  };
  "graph.keyboardInstructions": {  };
  "graph.openNote": {  };
  "graph.expandNeighborhood": {  };
  "graph.symmetricRelationship": {  };
  "graph.sourceSummary": { p0: string; p1: string; p2: string };
  "graph.derivedReverseSource": {  };
  "graph.originalAuthoredRelationship": {  };
  "graph.fieldSource": { p0: string; p1: string };
  "graph.nativeContent": {  };
  "graph.openAuthoringSource": {  };
  "graph.readOnlyEditingHint": {  };
  "graph.selectionInstructions": {  };
  "graph.clearSelection": {  };
  "graph.keyboardResults": {  };
  "graph.selectNode": { p0: string };
  "graph.openNode": { p0: string };
  "graph.zoomIn": {  };
  "graph.zoomOut": {  };
  "graph.fitViewport": {  };
  "graph.panLeft": {  };
  "graph.panRight": {  };
  "graph.panUp": {  };
  "graph.panDown": {  };
  "graph.nodeKeyboardInstructions": { p0: string };
  "tagPicker.searchAria": { p0: string };
  "tagPicker.previousPage": {  };
  "tagPicker.nextPage": {  };
  "tagPicker.fullPath": {  };
  "tagPicker.rootLevel": {  };
  "tagPicker.directTagPlaceholder": {  };
  "tagPicker.currentSelection": { p0: string };
  "tagPicker.unavailableSelection": {  };
  "tagPicker.pageSummary": { p0: number; p1: number; p2: number };
  "tagTree.incompleteTree": {  };
  "tagTree.budgetExceeded": {  };
  "tagTree.invalidIdentityOrParent": {  };
  "tagTree.crossWorkspaceIdentity": {  };
  "tagTree.invalidParent": {  };
  "tagTree.cycle": {  };
  "tagTree.unavailableTag": {  };
  "tagTree.invalidMatchMode": {  };
  "tagTree.invalidLegacyShortcut": {  };
  "tagTree.invalidSavedMode": {  };
  "tagTree.invalidShortcutCollection": {  };
  "tagTree.missingShortcutMode": {  };
  "everyday.resultsTitle": { title: string };
  "native.runtimeUnavailable": {  };
  "native.startupUnavailable": {  };
  "native.closing": {  };
  "native.closeBlocked": {  };
  "native.hostStartFailed": {  };
  "native.libraryTitle": {  };
  "native.captureTitle": {  };
  "native.reminderSettings": {  };
  "reminder.genericBody": {  };
  "desktop.startupRequestFailed": {  };
  "heading.documentRootLabel": {  };
  "queryView.invalidRecoveryRecord": {  };
  "queryValue.absent": {  };
  "queryValue.explicitNull": {  };
  "queryValue.invalid": {  };
  "queryValue.unavailable": {  };
  "queryValue.unprojected": {  };
  "queryView.undatedGroup": {  };
  "queryView.disclosure": {  };
  "queryView.personalDisplayHelp": {  };
  "queryView.retainedUnprojectedChoice": { p0: string };
  "queryView.kindLabel": {  };
  "queryView.table": {  };
  "queryView.list": {  };
  "queryView.board": {  };
  "queryView.calendar": {  };
  "queryView.boardColumnLabel": {  };
  "queryView.calendarColumnLabel": {  };
  "queryView.visibleColumnLabel": { p0: string };
  "queryView.resetPersonal": {  };
  "queryView.missingProjectionColumn": { p0: string };
  "queryValidation.incompleteJsonString": {  };
  "queryValidation.jsonNestingExceeded": {  };
  "queryValidation.duplicateJsonMember": { p0: string };
  "queryValidation.planBudgetExceeded": {  };
  "queryValidation.planObjectRequired": {  };
  "queryValidation.unknownPlanMember": { p0: string };
  "queryValidation.scopeObjectRequired": {  };
  "queryValidation.invalidScope": {  };
  "queryValidation.typeArrayRequired": {  };
  "queryValidation.expressionArrayRequired": { p0: string };
  "queryValidation.invalidWhereOrTake": {  };
  "queryValidation.advancedObjectRequired": {  };
  "queryValidation.unionSourcesRequired": {  };
  "queryValidation.invalidParameterDeclaration": {  };
  "queryValidation.parameterObjectRequired": {  };
  "queryValidation.invalidNativeParameter": {  };
  "periodNavigation.day": {  };
  "periodNavigation.week": {  };
  "periodNavigation.month": {  };
  "periodNavigation.quarter": {  };
  "periodNavigation.year": {  };
  "periodNavigation.disclosure": {  };
  "periodNavigation.seriesPlaceholder": {  };
  "periodNavigation.seriesLabel": {  };
  "periodNavigation.keyPlaceholder": {  };
  "periodNavigation.keyLabel": {  };
  "periodNavigation.lookup": {  };
  "periodNavigation.series": {  };
  "periodNavigation.kind": {  };
  "periodNavigation.key": {  };
  "periodNavigation.previous": {  };
  "periodNavigation.next": {  };
  "periodNavigation.explicitPeriodHelp": {  };
  "periodNavigation.createDisclosure": {  };
  "periodNavigation.parentLabel": {  };
  "periodNavigation.namePlaceholder": {  };
  "periodNavigation.nameLabel": {  };
  "periodNavigation.titleLabel": {  };
  "periodNavigation.bodyLabel": {  };
  "periodNavigation.createOpen": {  };
  "periodNavigation.parent": {  };
  "periodNavigation.requiredName": {  };
  "periodNavigation.optionalTitle": {  };
  "periodNavigation.nativeBody": {  };
  "periodNavigation.uniqueSeriesHelp": {  };
  "periodNavigation.changedLookup": {  };
  "periodNavigation.schemaUnavailable": {  };
  "periodNavigation.definitionUnavailable": {  };
  "periodNavigation.exactKeyRequired": {  };
  "periodNavigation.resolving": {  };
  "periodNavigation.resolvedPeriod": { p0: string };
  "periodNavigation.resolvedBounds": { p0: string };
  "periodNavigation.lookupSummary": { p0: string; p1: number; p2: string };
  "periodNavigation.completeFrozenScope": {  };
  "periodNavigation.partialScope": {  };
  "periodNavigation.uniqueSeries": {  };
  "periodNavigation.multipleSeries": {  };
  "queryValidation.stableOpenRequired": {  };
  "periodNavigation.existingTargetUnavailable": {  };
  "periodNavigation.completeNoMatch": {  };
  "periodNavigation.partialNoMatch": {  };
  "periodNavigation.creationLocationRequired": {  };
  "periodNavigation.submittedOpenPending": { p0: string };
  "common.confirmOriginalOperation": {  };
  "periodNavigation.createdOpened": {  };
  "periodNavigation.createdWithNewInput": {  };
  "periodNavigation.originalOperationRetained": { p0: string; p1: string };
  "periodNavigation.lookupBeforeCreating": {  };
  "periodNavigation.confirmPreviousCreation": {  };
  "tagNavigation.disclosure": {  };
  "tagNavigation.readRegistry": {  };
  "tagNavigation.addCurrentDirectoryShortcut": {  };
  "tagNavigation.invalidRecoveryRecord": {  };
  "tagNavigation.newNameLabel": {  };
  "tagNavigation.createTag": {  };
  "tagNavigation.createAssignSaved": {  };
  "tagNavigation.confirmOriginal": {  };
  "tagNavigation.cancelOriginal": {  };
  "tagNavigation.treeScopeHelp": {  };
  "tagNavigation.savedNoteRequired": {  };
  "tagNavigation.readingRegistry": {  };
  "tagNavigation.newParentLabel": {  };
  "tagNavigation.sameNameWarning": { p0: number };
  "tagNavigation.completeRegistryRead": {  };
  "tagNavigation.registryUnavailable": { p0: string };
  "tagNavigation.searchLabel": {  };
  "tagNavigation.treePageSummary": { p0: number; p1: string; p2: number; p3: number; p4: number };
  "tagNavigation.searchMatches": {  };
  "tagNavigation.expandedItems": {  };
  "tagNavigation.collapseDescendants": {  };
  "tagNavigation.expandDescendants": {  };
  "tagNavigation.subtreeEntry": { p0: string };
  "tagNavigation.exactEntry": {  };
  "tagNavigation.saveSubtreeShortcut": {  };
  "tagNavigation.saveExactShortcut": {  };
  "tagNavigation.rename": {  };
  "tagNavigation.renamePrompt": {  };
  "tagNavigation.changeParent": {  };
  "tagNavigation.completePath": {  };
  "tagNavigation.previousPage": {  };
  "tagNavigation.nextPage": {  };
  "tagNavigation.parentDialogTitle": {  };
  "tagNavigation.parentLabel": {  };
  "tagNavigation.previewParentChange": {  };
  "tagNavigation.directoryShortcutAdded": {  };
  "tagNavigation.directoryTargetState": { p0: string };
  "tagNavigation.missingTarget": {  };
  "tagNavigation.unavailableIdentity": {  };
  "tagNavigation.persistenceBeforeSendFailed": { p0: string };
  "tagNavigation.noPendingOperation": {  };
  "tagNavigation.preparationMismatch": {  };
  "tagNavigation.originalEnded": {  };
  "tagNavigation.committedPlanIdMissing": {  };
  "tagNavigation.originalPlanIdMissing": {  };
  "tagNavigation.cancelCommitUnconfirmed": {  };
  "tagNavigation.registrationUnconfirmed": {  };
  "tagNavigation.assignmentCommittedSessionChanged": {  };
  "tagNavigation.committedWithoutPreparation": {  };
  "tagNavigation.registrationComplete": {  };
  "tagNavigation.recoveryPersistenceFailed": { p0: string };
  "tagNavigation.originalRetained": { p0: string; p1: string };
  "tagNavigation.directoryConfirmationTitle": {  };
  "tagNavigation.renameConfirmationTitle": {  };
  "tagNavigation.createAssignConfirmationTitle": {  };
  "tagNavigation.createConfirmationTitle": {  };
  "tagNavigation.directoryConfirmationHelp": {  };
  "tagNavigation.assignmentConfirmationHelp": { p0: string };
  "tagNavigation.exactPlanDisclosure": {  };
  "tagNavigation.commitPreview": {  };
  "queryStatus.superseded": {  };
  "queryStatus.frozenSummary": { p0: string; p1: number; p2: string; p3: string; p4: string };
  "queryStatus.completeFrozen": {  };
  "queryStatus.partialFrozen": {  };
  "queryStatus.displayedCountSuffix": { p0: number };
  "queryStatus.unconfirmedCurrentnessSuffix": {  };
  "queryStatus.completeFrozenEmptySuffix": {  };
  "queryStatus.stale": {  };
  "queryStatus.partialSummary": { p0: number; p1: string };
  "queryStatus.limitReachedSuffix": {  };
  "queryStatus.limitedCompleteSummary": { p0: number; p1: number };
  "queryStatus.completeSummary": { p0: number };
  "queryStatus.completeEmpty": {  };
  "queryView.invalidFieldBinding": { p0: string };
  "queryValidation.nestedLiteralUnsupported": {  };
  "queryValidation.ambiguousValueBranch": {  };
  "queryValidation.scalarRepresentationMismatch": {  };
  "queryValidation.navigationValueMissing": {  };
  "queryValidation.navigationFieldInvalid": {  };
  "queryValidation.navigationBranchAmbiguous": {  };
  "queryValidation.nestedNavigationUnsupported": {  };
  "queryValue.aggregateFallback": {  };
  "queryPanel.title": {  };
  "queryPanel.valueNavigationTitle": {  };
  "queryShortcut.invalidItem": {  };
  "queryShortcut.recoveryFailed": { p0: string };
  "queryValidation.directoryIdentityUnavailable": {  };
  "queryValidation.libraryIdentityUnavailable": {  };
  "queryStatus.savedDefinitionUpdated": {  };
  "queryStatus.pinnedDefinitionDiffers": {  };
  "queryStatus.selectionLeftResult": {  };
  "queryStatus.selectionCoverageUnknown": {  };
  "queryCapture.title": {  };
  "queryPanel.libraryTitle": {  };
  "common.refresh": {  };
  "queryPanel.copyDefinitionToTemporary": {  };
  "queryPanel.exactPlanHelp": {  };
  "queryPanel.queryDisclosure": {  };
  "queryPanel.searchTitlePlaceholder": {  };
  "queryPanel.searchTitleLabel": {  };
  "queryPanel.wholeLibrary": {  };
  "queryPanel.liveNotes": {  };
  "queryPanel.readOnlyTrash": {  };
  "queryPanel.includeDescendants": {  };
  "queryPanel.searchBody": {  };
  "queryPanel.scopeLabel": {  };
  "queryView.chart": {  };
  "queryView.detailedDensity": {  };
  "queryView.compactDensity": {  };
  "queryView.densityLabel": {  };
  "queryPanel.sortLabel": {  };
  "queryView.bodySummaries": {  };
  "queryView.thumbnails": {  };
  "queryPanel.savedSelectionSummary": { p0: string; p1: string; p2: string };
  "queryPanel.pinnedDefinition": {  };
  "queryPanel.currentDefinition": {  };
  "queryPanel.directoryChip": { p0: string };
  "queryPanel.entireLibrary": {  };
  "queryPanel.typeChip": { p0: string };
  "queryPanel.switchToExactTag": {  };
  "queryPanel.switchToSubtreeTag": {  };
  "queryColumn.title": {  };
  "queryPanel.descendingToggle": {  };
  "queryPanel.ascendingToggle": {  };
  "queryFilter.disclosure": {  };
  "queryFilter.typeLabel": {  };
  "queryOperator.equals": {  };
  "queryOperator.notEquals": {  };
  "queryOperator.greaterThan": {  };
  "queryOperator.atLeast": {  };
  "queryOperator.lessThan": {  };
  "queryOperator.atMost": {  };
  "queryOperator.startsWith": {  };
  "queryOperator.endsWith": {  };
  "queryOperator.hasItem": {  };
  "queryOperator.empty": {  };
  "queryOperator.present": {  };
  "queryOperator.containsText": {  };
  "queryOperator.explicitNone": {  };
  "queryFilter.valueTypeLabel": {  };
  "queryFilter.exactValueLabel": {  };
  "queryFilter.exactValue": {  };
  "queryFilter.add": {  };
  "queryFilter.fieldLabel": {  };
  "queryFilter.conditionLabel": {  };
  "queryFilter.unavailableOriginalField": {  };
  "queryFilter.unavailableOriginalBranch": {  };
  "queryValidation.containsTextFieldRequired": {  };
  "queryFilter.advancedDisclosure": {  };
  "queryFilter.celLabel": {  };
  "queryFilter.applyCel": {  };
  "queryFilter.projectionLabel": {  };
  "queryAggregate.noteCount": {  };
  "queryAggregate.sum": {  };
  "queryAggregate.minimum": {  };
  "queryAggregate.maximum": {  };
  "queryAggregate.run": {  };
  "queryAggregate.groupLabel": {  };
  "queryAggregate.numericFieldLabel": {  };
  "queryAggregate.unavailableOriginalField": {  };
  "queryAggregate.returnToNotes": {  };
  "queryAggregate.partialInputHelp": {  };
  "queryPanel.displayLimitLabel": {  };
  "queryView.resetLocal": {  };
  "queryFilter.addTypePlaceholder": {  };
  "queryAggregate.noFieldGrouping": {  };
  "queryFilter.unavailableRetainedValue": {  };
  "queryAggregate.unavailableRetainedChoice": {  };
  "queryFilter.unavailableProjection": {  };
  "queryFilter.unavailableProjectionChoice": {  };
  "queryView.boardGroupFieldLabel": {  };
  "queryView.calendarDateFieldLabel": {  };
  "queryView.chartValueFieldLabel": {  };
  "queryAggregate.countOutput": {  };
  "queryAdvanced.disclosure": {  };
  "queryAdvanced.planLabel": {  };
  "queryAdvanced.parametersLabel": {  };
  "queryArguments.title": {  };
  "queryArguments.noDeclarations": {  };
  "queryArguments.modeLabel": { p0: string };
  "queryArguments.chooseValue": {  };
  "queryArguments.enterValue": {  };
  "queryArguments.useDefault": {  };
  "queryArguments.defaultValue": { p0: string };
  "queryArguments.apply": {  };
  "queryArguments.changed": {  };
  "queryArguments.applied": {  };
  "queryAdvanced.planHelp": {  };
  "queryAdvanced.loadCurrentPlan": {  };
  "queryAdvanced.planField": {  };
  "queryAdvanced.parametersField": {  };
  "queryAdvanced.runPlan": {  };
  "queryAdvanced.rerunParameters": {  };
  "queryAdvanced.returnToVisual": {  };
  "queryAdvanced.loadUnnestExample": {  };
  "queryAdvanced.nativeSyntaxHelp": {  };
  "queryFacets.currentScopeTitle": {  };
  "queryFacets.currentScopeKnownTitle": {  };
  "queryFacets.loadedResultsTitle": {  };
  "queryShortcut.disclosure": {  };
  "queryShortcut.addCurrent": {  };
  "queryShortcut.namePrompt": {  };
  "queryShortcut.defaultNewName": {  };
  "queryShortcut.localStorageHelp": {  };
  "queryShortcut.backupResetInvalid": {  };
  "tagNavigation.subtreeMode": {  };
  "queryShortcut.moveUp": {  };
  "queryShortcut.remove": {  };
  "queryShortcut.recentEntry": { p0: string; p1: string };
  "queryShortcut.trashSuffix": {  };
  "queryShortcut.originalLibraryRequired": {  };
  "queryShortcut.tagModeRequired": {  };
  "queryValidation.tagsFieldUnavailable": {  };
  "queryFilter.tagChip": { p0: string; p1: string };
  "queryShortcut.stableTargetMissing": {  };
  "queryShortcut.targetState": { p0: string };
  "queryShortcut.targetMissing": {  };
  "queryShortcut.tagModeMissing": {  };
  "queryShortcut.directoryUnavailable": {  };
  "queryShortcut.targetUnavailable": { p0: string };
  "queryDefinition.openOwnerRequired": {  };
  "queryDefinition.disclosure": {  };
  "queryDefinition.readCurrentNote": {  };
  "queryDefinition.ownerRevision": { p0: string };
  "queryDefinition.noRetainedRevision": {  };
  "queryDefinition.pinExactRevision": {  };
  "queryDefinition.readModeLabel": {  };
  "queryDefinition.pinnedRevisionLabel": {  };
  "queryDefinition.openAndQuery": {  };
  "queryDefinition.ownerChangedRetained": {  };
  "queryDefinition.updateAndSaveNote": {  };
  "queryDefinition.ownerChangedBeforeSave": {  };
  "queryDefinition.namedRevisionLabel": { p0: string };
  "queryDefinition.unavailableRetainedName": { p0: string };
  "queryDefinition.noSavedDefinitionsSuffix": {  };
  "queryDefinition.namePlaceholder": {  };
  "queryDefinition.nameLabel": {  };
  "queryDefinition.saveQueryAndNote": {  };
  "queryDefinition.saveScopeHelp": {  };
  "queryDefinition.confirmPreviousSave": {  };
  "queryDefinition.saveReceiptUnavailable": {  };
  "queryDefinition.noteAndNameRequired": {  };
  "queryDefinition.invalidName": {  };
  "queryDefinition.saved": {  };
  "queryDefinition.originalSaveRetainedSuffix": {  };
  "queryDefinition.originalDraftRetainedSuffix": {  };
  "queryDefinition.historicalRevisionRequired": {  };
  "queryPanel.openLibraryHelp": {  };
  "queryPanel.ordinaryFolderHelp": {  };
  "queryStatus.readingScope": {  };
  "queryStatus.failed": { p0: string };
  "queryPanel.retryQuery": {  };
  "queryPanel.outputResults": {  };
  "queryValidation.frozenOutputIdMissing": {  };
  "queryPanel.outputFallbackLabel": {  };
  "queryStatus.readRevision": { p0: string };
  "queryStatus.perFileSnapshotHelp": {  };
  "queryStatus.exactSnapshotHelp": { p0: string };
  "queryStatus.frozenSnapshotFallback": {  };
  "queryStatus.pendingAdmissionCount": { p0: number };
  "queryAggregate.knownInputOnly": {  };
  "queryStatus.diagnosticCount": { p0: number };
  "queryStatus.frozenNoMatchingNotes": {  };
  "queryStatus.currentNoMatchingNotes": {  };
  "queryStatus.partialNoMatchingRows": {  };
  "queryView.equivalentTable": {  };
  "queryValidation.generatedRowReadOnly": {  };
  "queryValidation.rowLifecycleMissing": {  };
  "queryValidation.trashRowIdentityMissing": {  };
  "queryView.filenameFallbackTitle": {  };
  "queryView.unpin": {  };
  "queryView.pin": {  };
  "queryShortcut.addRow": {  };
  "queryEdit.inlineDisclosure": {  };
  "selectionReview.queue": {  };
  "selectionReview.queueCount": { label: string; count: number };
  "selectionReview.all": {  };
  "selectionReview.pending": {  };
  "selectionReview.location": {  };
  "selectionReview.empty": {  };
  "selectionReview.comment": {  };
  "selectionReview.suggest": {  };
  "selectionReview.existingDraft": {  };
  "projectTemplate.project": {  };
  "projectTemplate.meeting": {  };
  "projectTemplate.person": {  };
  "sectionCapture.title": {  };
  "sectionCapture.chooseNote": {  };
  "sectionCapture.noNote": {  };
  "sectionCapture.where": {  };
  "sectionCapture.material": {  };
  "sectionCapture.bodyEnd": {  };
  "sectionCapture.apply": {  };
  "sectionCapture.done": {  };
  "sectionCapture.noSection": {  };
  "sectionCapture.changed": {  };
  "projectRow.resume": {  };
  "projectRow.recentSaves": {  };
  "projectRow.layouts": {  };
  "projectRow.writingLayout": {  };
  "projectRow.researchLayout": {  };
  "projectRow.addInColumn": {  };
  "projectRow.noteSource": {  };
  "projectRow.resultDetails": {  };
  "projectRow.saveNote": {  };
  "projectRow.openNote": {  };
  "projectRow.draftApplied": {  };
  "queryEdit.inlineHelp": {  };
  "queryEdit.fieldShapeChanged": {  };
  "queryEdit.discardOldFieldInput": {  };
  "queryEdit.resultFieldLabel": { p0: string };
  "queryEdit.readTagCatalog": {  };
  "queryEdit.applyField": {  };
  "queryEdit.statusAction": { p0: string };
  "queryEdit.doneStatus": {  };
  "queryEdit.openStatus": {  };
  "queryView.filenameFallback": {  };
  "queryView.emptyBody": {  };
  "queryView.bodySummaryState": { p0: string };
  "queryView.thumbnailLifecycleUnavailable": {  };
  "queryView.thumbnailBasisUnavailable": {  };
  "queryView.tableCaption": { p0: string; p1: number };
  "queryView.partialCaptionScope": {  };
  "queryView.currentCaptionScope": {  };
  "queryColumn.noteOrRow": {  };
  "queryColumn.actions": {  };
  "queryView.boardHelp": { p0: string };
  "queryView.calendarHelp": { p0: string };
  "queryView.undatedCount": { p0: number };
  "queryView.chartHelp": { p0: string };
  "queryView.noPlottableValues": {  };
  "queryView.nonNumericRows": { p0: number };
  "queryEdit.sessionReadOnly": {  };
  "queryEdit.rowWriteTargetMissing": {  };
  "queryEdit.documentIdentityMismatch": {  };
  "queryEdit.fieldIdentityChanged": {  };
  "queryEdit.fieldApplied": { p0: string };
  "queryValidation.trashTargetIdentityMissing": {  };
  "queryShortcut.openTargetUnavailable": { p0: string };
  "queryValidation.stableOpenUnavailable": {  };
  "queryValidation.trashSourceBasisMissing": {  };
  "queryEdit.confirmationTitle": { p0: string };
  "queryEdit.confirmationHelp": {  };
  "queryEdit.applyDraft": {  };
  "capture.closeRetained": {  };
  "queryValidation.unsupportedOperator": {  };
  "queryValidation.containsTextValueRequired": {  };
  "queryPlan.fileCreated": {  };
  "queryPlan.fileModified": {  };
  "error.data.query.compactColumn": { column: string };
  "error.data.query.compactSort": { term: string };
  "error.data.query.fileTimeUnavailable": {  };
  "queryPlan.resultStage": {  };
  "queryPlan.stageWhere": {  };
  "queryPlan.stageName": {  };
  "queryPlan.stageExpression": {  };
  "queryPlan.addStage": {  };
  "queryPlan.invalidStage": {  };
  "queryPlan.projectTasks": {  };
  "queryPlan.projectOwnerHelp": {  };
  "queryPlan.projectOwnerQuery": {  };
  "queryPlan.missingPolicy": {  };
  "queryPlan.noteTypes": {  };
  "queryPlan.typeLabel": { p0: string };
  "queryPlan.removeCondition": {  };
  "queryPlan.noCondition": {  };
  "queryPlan.filterFieldLabel": {  };
  "queryPlan.filterOperatorLabel": {  };
  "queryPlan.nestedFilterHelp": {  };
  "queryPlan.filterValueLabel": {  };
  "queryText.mode": {  };
  "queryText.all": {  };
  "queryText.any": {  };
  "queryText.phrase": {  };
  "queryText.exclude": {  };
  "queryDates.title": {  };
  "queryDates.field": {  };
  "queryDates.period": {  };
  "error.data.query.calendarBoundArguments": {  };
  "queryDates.beforeToday": {  };
  "queryDates.throughToday": {  };
  "queryDates.next": {  };
  "queryDates.endpointHelp": {  };
  "error.data.query.numericMetricType": {  };
  "queryAggregate.countValues": {  };
  "queryAggregate.countDistinct": {  };
  "queryAggregate.avg": {  };
  "error.data.query.hostNoteRequired": {  };
  "queryDates.today": {  };
  "queryDates.yesterday": {  };
  "queryDates.current": {  };
  "queryDates.previous": {  };
  "queryDates.past": {  };
  "queryDates.future": {  };
  "queryDates.between": {  };
  "queryDates.unit": {  };
  "queryDates.week": {  };
  "queryDates.month": {  };
  "queryDates.quarter": {  };
  "queryDates.year": {  };
  "queryDates.days": {  };
  "queryDates.start": {  };
  "queryDates.end": {  };
  "queryDates.zone": {  };
  "queryDates.adopt": {  };
  "queryRelations.title": {  };
  "queryRelations.relation": {  };
  "queryRelations.nextRelation": {  };
  "queryRelations.direction": {  };
  "queryRelations.forward": {  };
  "queryRelations.inverse": {  };
  "queryRelations.firstHop": {  };
  "queryRelations.secondHop": {  };
  "queryRelations.addHop": {  };
  "queryRelations.updateHop": {  };
  "queryRelations.backToSource": {  };
  "queryRelations.useSource": {  };
  "queryRelations.adoptFilterFirst": {  };
  "queryConditions.all": {  };
  "queryConditions.any": {  };
  "queryConditions.not": {  };
  "queryConditions.group": {  };
  "queryConditions.wrap": {  };
  "queryConditions.addTo": {  };
  "queryConditions.edit": { p0: string };
  "queryConditions.target": { p0: number };
  "queryPlan.filterTitle": {  };
  "queryPlan.addCondition": {  };
  "queryPlan.advancedCelDisclosure": {  };
  "queryPlan.celProposalLabel": {  };
  "queryPlan.adoptCondition": {  };
  "queryPlan.projectionLegend": {  };
  "queryPlan.projectionFieldLabel": { p0: string };
  "queryPlan.outputNameConflict": {  };
  "queryPlan.sortSummary": { p0: string; p1: string; p2: string };
  "queryPlan.descending": {  };
  "queryPlan.ascending": {  };
  "queryPlan.nullsFirst": {  };
  "queryPlan.nullsLast": {  };
  "queryPlan.removeSort": { p0: number };
  "queryPlan.sortFieldLabel": {  };
  "queryPlan.sortDirectionLabel": {  };
  "queryPlan.addSort": {  };
  "queryPlan.groupSortHelp": {  };
  "queryPlan.nullPlacement": {  };
  "queryPlan.metric": {  };
  "queryPlan.groupKey": {  };
  "queryPlan.outputName": {  };
  "queryPlan.removeColumn": {  };
  "queryPlan.addKey": {  };
  "queryPlan.editFunction": {  };
  "queryPlan.noNewKey": {  };
  "queryPlan.expressionField": {  };
  "queryPlan.insertField": {  };
  "queryPlan.invalidGroup": {  };
  "queryPlan.groupingDisclosure": {  };
  "queryPlan.groupFieldLabel": {  };
  "queryPlan.aggregateFunctionLabel": {  };
  "queryAggregate.count": {  };
  "queryAggregate.minimumValue": {  };
  "queryAggregate.maximumValue": {  };
  "queryPlan.aggregateFieldLabel": {  };
  "queryPlan.adoptGrouping": {  };
  "queryPlan.removeGrouping": {  };
  "queryPlan.takeLabel": {  };
  "queryCall.ownerHelp": { p0: string };
  "queryCall.selectionModeLabel": {  };
  "queryCall.pinnedRevisionLabel": {  };
  "queryCall.argumentExpressionLabel": { p0: string };
  "queryCall.removeArgument": { p0: string };
  "queryCall.newArgumentNameLabel": {  };
  "queryCall.argumentHelp": {  };
  "queryCall.addArgument": {  };
  "queryCall.invalidArgumentName": {  };
  "embeddedQuery.sourceBasisChanged": {  };
  "embeddedQuery.patchByteBasisMismatch": {  };
  "embeddedQuery.editOutsideDefinition": {  };
  "embeddedQuery.patchDraftMismatch": {  };
  "embeddedQuery.adjacentWriteTargetMissing": {  };
  "embeddedQuery.moveAcrossContentRefused": {  };
  "embeddedQuery.arrangementContentMismatch": {  };
  "embeddedQuery.viewStorageUnavailable": {  };
  "embeddedQuery.discoveryRangeMismatch": {  };
  "embeddedQuery.regionLabel": { p0: string };
  "embeddedQuery.oldDraftSuffix": {  };
  "embeddedQuery.unassociatedSource": {  };
  "embeddedQuery.relocatingSource": {  };
  "embeddedQuery.currentNotRun": {  };
  "embeddedQuery.draftPreviewHelp": {  };
  "embeddedQuery.viewSourceNote": {  };
  "embeddedQuery.sourceNavigationUnavailable": {  };
  "embeddedQuery.running": {  };
  "embeddedQuery.refreshResults": {  };
  "embeddedQuery.runDraft": {  };
  "embeddedQuery.completeSourceLabel": {  };
  "embeddedQuery.sourcePreviewHelp": {  };
  "embeddedQuery.collapseSource": {  };
  "embeddedQuery.expandSource": {  };
  "embeddedQuery.collapseBuilder": {  };
  "embeddedQuery.openBuilder": {  };
  "embeddedQuery.builderCatalogSuperseded": {  };
  "embeddedQuery.editSource": {  };
  "embeddedQuery.partialBuilder": {  };
  "embeddedQuery.builderUnsupported": {  };
  "embeddedQuery.previewUnavailable": { p0: string };
  "embeddedQuery.executionEligibilityUnavailable": {  };
  "embeddedQuery.occurrenceReadOnly": {  };
  "embeddedQuery.readModeHelp": {  };
  "embeddedQuery.moreDisclosure": {  };
  "embeddedQuery.moveUp": {  };
  "embeddedQuery.moveDown": {  };
  "embeddedQuery.removeHere": {  };
  "embeddedQuery.callOwnerHelp": { p0: string; p1: string };
  "embeddedQuery.pinnedCallDefinition": { p0: string };
  "embeddedQuery.currentCallDefinition": {  };
  "embeddedQuery.openDefinitionOwner": {  };
  "embeddedQuery.parametersDisclosure": {  };
  "embeddedQuery.parametersLabel": { p0: string };
  "embeddedQuery.previewParametersHelp": {  };
  "embeddedQuery.sourceExpansionUnavailable": {  };
  "embeddedQuery.viewPersistenceFailed": {  };
  "embeddedQuery.computing": {  };
  "embeddedQuery.noResultYet": {  };
  "embeddedQuery.outputRequiresCurrentRun": {  };
  "embeddedQuery.oldInputSuffix": {  };
  "embeddedQuery.resultBasisSummary": { p0: string; p1: string; p2: string; p3: string };
  "queryCoverage.complete": {  };
  "queryCoverage.partial": {  };
  "queryStatus.displayLimitSuffix": {  };
  "queryStatus.externalPendingSuffix": {  };
  "embeddedQuery.aggregateKnownInputHelp": {  };
  "embeddedQuery.frozenCompleteEmpty": {  };
  "embeddedQuery.statedScopeCompleteEmpty": {  };
  "embeddedQuery.knownScopeEmpty": {  };
  "embeddedQuery.projectionChanged": {  };
  "queryValue.generatedRowFallback": {  };
  "queryColumn.note": {  };
  "queryPanel.openAuthorizedResource": {  };
  "embeddedQuery.builderTitle": {  };
  "embeddedQuery.typesLabel": {  };
  "embeddedQuery.conditionLabel": {  };
  "embeddedQuery.takeLabel": {  };
  "embeddedQuery.builderApplyHelp": {  };
  "embeddedQuery.applyBuilder": {  };
  "embeddedQuery.discardBuilder": {  };
  "embeddedQuery.removeCallHelp": {  };
  "embeddedQuery.removeDefinitionHelp": {  };
  "embeddedQuery.confirmRemoval": {  };
  "embeddedQuery.arrangementWriteUnavailable": {  };
  "embeddedQuery.arrangementBasisChanged": {  };
  "embeddedQuery.arrangementEligibilityChanged": {  };
  "embeddedQuery.editSourceUnavailable": {  };
  "embeddedQuery.editBasisChanged": {  };
  "embeddedQuery.editEligibilityChanged": {  };
  "embeddedQuery.sourceProposalLabel": { p0: string };
  "embeddedQuery.sourceDialogTitle": { p0: string };
  "embeddedQuery.sourceDialogHelp": {  };
  "embeddedQuery.confirmSourceProposal": {  };
  "embeddedQuery.cancelSourceProposal": {  };
  "hostedQuery.productBody": {  };
  "hostedQuery.productHeadings": {  };
  "hostedQuery.productSelf": {  };
  "hostedQuery.invalidCell": {  };
  "hostedQuery.environmentChanged": {  };
  "hostedQuery.catalogRefreshFailed": {  };
  "hostedQuery.title": {  };
  "hostedQuery.authorizationHelp": {  };
  "hostedQuery.catalogUnavailable": {  };
  "hostedQuery.draftPersistenceFailed": {  };
  "hostedQuery.changedWhileBusy": {  };
  "hostedQuery.changedNotRun": {  };
  "hostedQuery.originalChoiceUnavailable": { p0: string };
  "hostedQuery.providersTitle": {  };
  "hostedQuery.seriesPoliciesTitle": {  };
  "hostedQuery.seriesPolicySummary": { p0: string; p1: string; p2: string; p3: string; p4: string; p5: string };
  "hostedQuery.dependencyUnavailable": {  };
  "hostedQuery.policyUnavailableSuffix": {  };
  "hostedQuery.originalDependencyChanged": { p0: string; p1: string; p2: string };
  "hostedQuery.removeOriginalDependency": { p0: string; p1: string };
  "hostedQuery.noDependencies": { p0: string };
  "hostedQuery.scopeLegend": {  };
  "hostedQuery.partialScopeCatalog": {  };
  "hostedQuery.allAuthorizedObjects": {  };
  "hostedQuery.noteDirectoryKind": {  };
  "hostedQuery.managedDirectoryKind": {  };
  "hostedQuery.unavailableSuffix": {  };
  "hostedQuery.retainedScopeChoice": { p0: string };
  "hostedQuery.directoryScopeLabel": {  };
  "hostedQuery.lifecycleLabel": {  };
  "hostedQuery.descendantsLabel": {  };
  "hostedQuery.unappliedScopeHelp": {  };
  "hostedQuery.invalidPlanScopeHelp": {  };
  "hostedQuery.outerScopeHelp": {  };
  "hostedQuery.applyScope": {  };
  "hostedQuery.discardScope": {  };
  "hostedQuery.scopeAuthorizationHelp": {  };
  "hostedQuery.unreadableRecovery": {  };
  "hostedQuery.discardRecovery": {  };
  "hostedQuery.completeCatalog": {  };
  "hostedQuery.partialCatalog": {  };
  "hostedQuery.unknownCatalogCoverage": {  };
  "hostedQuery.partialDependencyCatalog": {  };
  "hostedQuery.definitionSourceUnavailable": { p0: string };
  "hostedQuery.providerUnavailable": { p0: string };
  "hostedQuery.seriesPolicyUnavailable": { p0: string };
  "hostedQuery.resourcesLegend": {  };
  "hostedQuery.fieldsLegend": {  };
  "hostedQuery.productsLegend": {  };
  "hostedQuery.relationsLegend": {  };
  "hostedQuery.explicitDependencyHelp": {  };
  "hostedQuery.refreshCatalog": {  };
  "hostedQuery.planLabel": {  };
  "hostedQuery.parametersLabel": {  };
  "hostedQuery.visualDisclosure": {  };
  "hostedQuery.planControlsDisclosure": {  };
  "hostedQuery.adoptControlProposal": {  };
  "hostedQuery.controlProposalSuperseded": {  };
  "hostedQuery.combinationLabel": {  };
  "hostedQuery.unionExample": {  };
  "hostedQuery.distinctExample": {  };
  "hostedQuery.parameterExample": {  };
  "hostedQuery.addCombination": {  };
  "hostedQuery.nativeExampleHelp": {  };
  "hostedQuery.running": {  };
  "hostedQuery.run": {  };
  "hostedQuery.tagsDisclosure": {  };
  "hostedQuery.readTags": {  };
  "hostedQuery.tagModeLabel": {  };
  "hostedQuery.tagPickerLabel": {  };
  "hostedQuery.addTagCondition": {  };
  "hostedQuery.tagRequired": {  };
  "hostedQuery.nestedTagConditionRefused": {  };
  "hostedQuery.tagsFieldUnavailable": {  };
  "hostedQuery.tagScopeHelp": {  };
  "hostedQuery.savedDefinitionsDisclosure": {  };
  "hostedQuery.definitionOwnerLabel": {  };
  "hostedQuery.definitionLabel": {  };
  "hostedQuery.selectDefinitionPlaceholder": {  };
  "hostedQuery.definitionModeLabel": {  };
  "hostedQuery.currentDefinitionChoice": {  };
  "hostedQuery.pinnedDefinitionChoice": {  };
  "hostedQuery.definitionRevisionLabel": {  };
  "hostedQuery.readDefinition": {  };
  "hostedQuery.createCall": {  };
  "hostedQuery.definitionRequired": {  };
  "hostedQuery.exactHistoricalDefinitionRequired": {  };
  "hostedQuery.definitionEditingHelp": {  };
  "hostedQuery.pinnedDefinitionUnavailable": {  };
  "hostedQuery.definitionReceiptMismatch": {  };
  "hostedQuery.definitionKeyMismatch": {  };
  "hostedQuery.definitionReadSummary": { p0: string; p1: string; p2: number; p3: string };
  "hostedQuery.exactPinnedDefinition": {  };
  "hostedQuery.definitionRevisionUnavailable": {  };
  "hostedQuery.partialDefinitionSuffix": { p0: string };
  "hostedQuery.partialDefinitionFallback": {  };
  "hostedQuery.runningInputHelp": {  };
  "hostedQuery.scopeDecisionRequired": {  };
  "hostedQuery.objectAuthorizationChanged": {  };
  "hostedQuery.objectPermissionIncomplete": { p0: string };
  "hostedQuery.frozenResultsObtained": {  };
  "hostedQuery.resultBasisSummary": { p0: string; p1: string; p2: string; p3: string; p4: string };
  "hostedQuery.previousInputSuffix": {  };
  "hostedQuery.aggregateKnownInputHelp": {  };
  "hostedQuery.resultTableLabel": {  };
  "hostedQuery.navigationColumn": {  };
  "hostedQuery.resourceUnavailable": {  };
  "hostedQuery.openBody": {  };
  "hostedQuery.noBodyRead": {  };
  "hostedQuery.editField": { p0: string; p1: string };
  "hostedQuery.trashReadOnlyHelp": {  };
  "hostedQuery.completeEmpty": {  };
  "hostedQuery.partialEmpty": {  };
  "hostedQuery.outputOffice": {  };
  "queryChoice.unavailable": { label: string };
  "reminder.deliveryRecords": {  };
  "reminder.noScheduledTasks": {  };
  "reminder.failedBeforeCall": {  };
  "error.invalidResponse": {  };
  "error.networkRequest": {  };
  "error.nativeLocalUnavailable": {  };
  "error.nativeLocalOperationUnavailable": {  };
  "error.nativeLocalResultUnknown": {  };
  "error.nativeLocalBusy": {  };
  "diagnostic.os": {  };
  "diagnostic.json": {  };
  "diagnostic.typst": {  };
  "diagnostic.network": {  };
  "diagnostic.externalTool": {  };
  "diagnostic.dependency": {  };
  "nodeContents.preferencePersistenceFailed": {  };
  "nodeContents.exactParentMissing": {  };
  "nodeContents.sortLabel": {  };
  "nodeContents.nameOrder": {  };
  "nodeContents.pathOrder": {  };
  "nodeContents.authoredOrder": {  };
  "nodeContents.thumbnailsLabel": {  };
  "nodeContents.summariesLabel": {  };
  "nodeContents.densityLabel": {  };
  "nodeContents.resetPreferences": {  };
  "nodeContents.selectedActions": {  };
  "nodeContents.selectEntryLabel": { p0: string };
  "nodeContents.bodyEntryUnsupported": {  };
  "nodeContents.directoryKind": {  };
  "nodeContents.preview": {  };
  "nodeContents.summaryUnavailable": {  };
  "nodeContents.thumbnailBasisMissing": {  };
  "nodeContents.thumbnailAuthorityMissing": {  };
  "nodeContents.moveDown": {  };
  "nodeContents.moveLabel": { p0: string; p1: string };
  "nodeContents.noFilterMatch": {  };
  "nodeContents.emptyNode": {  };
  "nodeContents.authoredOrderHelp": {  };
  "nodeContents.personalOrderHelp": {  };
  "nodeContents.parentRegistrationRequired": {  };
  "nodeContents.orderScopeIncomplete": {  };
  "nodeContents.originalOrderStatus": { p0: string; p1: string };
  "nodeContents.inspectOriginalOrder": {  };
  "nodeContents.retryOriginalPrepare": {  };
  "nodeContents.confirmOriginalChanges": {  };
  "nodeContents.cancelOriginalPlan": {  };
  "nodeContents.finishOriginalOperation": {  };
  "nodeContents.orderReceiptMismatch": {  };
  "nodeContents.orderCommitted": {  };
  "nodeContents.orderDialogTitle": {  };
  "nodeContents.unavailableStableObject": {  };
  "nodeContents.parentSummary": { p0: string };
  "nodeContents.orderWriteScopeHelp": {  };
  "nodeContents.originalOrderHeading": {  };
  "nodeContents.proposedOrderHeading": {  };
  "nodeContents.planChangeSummary": { p0: string; p1: string; p2: number };
  "nodeContents.checkOriginalPlan": {  };
  "nodeContents.retainWithoutCommit": {  };
  "nodeContents.commitOriginalOrder": {  };
  "nodeContents.prepareOrder": {  };
  "nodeContents.originalChanged": {  };
  "nodeContents.parentBasisChanged": {  };
  "nodeContents.parentReceiptMismatch": {  };
  "nodeContents.preferenceRecoveryFailed": {  };
  "nodeContents.recoveryBlocked": { p0: string };
  "thumbnail.absent": {  };
  "thumbnail.building": {  };
  "thumbnail.ready": {  };
  "thumbnail.failed": {  };
  "thumbnail.unsupported": {  };
  "thumbnail.unavailable": {  };
  "thumbnail.sourceBasisMissing": {  };
  "thumbnail.unknownState": {  };
  "thumbnail.waitingVisible": {  };
  "thumbnail.resourceBasisMissing": {  };
  "thumbnail.exactResourceVersion": { p0: string };
  "thumbnail.decodeIncomplete": {  };
  "dataValidation.patchRangeInvalid": {  };
  "dataValidation.patchReadbackMismatch": {  };
  "field.status": {  };
  "field.due": {  };
  "field.start": {  };
  "field.priority": {  };
  "field.project": {  };
  "field.completedAt": {  };
  "field.names": {  };
  "field.phones": {  };
  "field.emails": {  };
  "field.addresses": {  };
  "field.websites": {  };
  "field.accounts": {  };
  "field.tags": {  };
  "field.publication": {  };
  "field.contributors": {  };
  "field.resources": {  };
  "field.note": {  };
  "field.number": {  };
  "field.value": {  };
  "field.text": {  };
  "field.nodeReference": {  };
  "field.kind": {  };
  "field.role": {  };
  "field.agent": {  };
  "field.creditedAs": {  };
  "field.date": {  };
  "field.amount": {  };
  "field.currency": {  };
  "field.unit": {  };
  "field.validity": {  };
  "field.source": {  };
  "field.period": {  };
  "field.range": {  };
  "field.event": {  };
  "field.dependency": {  };
  "type.person": {  };
  "type.organization": {  };
  "type.task": {  };
  "type.work": {  };
  "type.paper": {  };
  "type.periodNote": {  };
  "type.rangeNote": {  };
  "nativeValue.hasValue": {  };
  "nativeValue.explicitNone": {  };
  "nativeValue.unavailableComputed": {  };
  "dataValidation.schemaExpansionFailed": { p0: string };
  "dataValidation.typeConflict": { p0: string; p1: string };
  "dataValidation.recordValueRequired": {  };
  "dataValidation.shapeUnknown": {  };
  "dataValidation.unionUnknownMembersPreserved": {  };
  "dataValidation.scalarRequired": {  };
  "dataValidation.exactIntegerIncomplete": {  };
  "dataValidation.numberIncomplete": {  };
  "nativeValue.booleanYes": {  };
  "nativeValue.booleanNo": {  };
  "referenceForm.loadingChoices": {  };
  "referenceForm.chooseActual": {  };
  "referenceForm.noChoices": {  };
  "referenceForm.loadingHelp": {  };
  "referenceForm.exactChoiceHelp": {  };
  "referenceForm.partialHelp": {  };
  "referenceForm.unavailableHelp": {  };
  "referenceForm.filenameFallback": { p0: string };
  "referenceForm.nodeListUnavailable": {  };
  "referenceForm.tagRegistryUnavailable": {  };
  "nativeEditor.nestingLimit": {  };
  "nativeEditor.fillValue": {  };
  "nativeEditor.chooseBranch": {  };
  "nativeEditor.branchLabel": { p0: string };
  "nativeEditor.ambiguousBranch": {  };
  "nativeEditor.shapeMismatch": {  };
  "nativeEditor.addMember": {  };
  "nativeEditor.removeMember": {  };
  "nativeEditor.setNone": {  };
  "nativeEditor.unboundReadOnly": { p0: string };
  "nativeEditor.arrayRequired": {  };
  "nativeEditor.emptyArray": {  };
  "nativeEditor.itemLegend": { p0: number };
  "nativeEditor.itemLabel": { p0: string; p1: number };
  "nativeEditor.addItem": {  };
  "nativeEditor.cancelledStatus": {  };
  "nativeEditor.unregisteredEnumChoice": { p0: string };
  "nativeEditor.nodeAddressPlaceholder": {  };
  "nativeEditor.phonePlaceholder": {  };
  "nativeEditor.exactDecimalPlaceholder": {  };
  "nativeEditor.tagPickerLabel": { p0: string };
  "nativeEditor.tagTreeUnavailable": {  };
  "nativeEditor.nodePickerLabel": { p0: string };
  "nativeEditor.instantHelp": {  };
  "nativeEditor.civilTimeHelp": {  };
  "dataPanel.regionLabel": {  };
  "dataPanel.openNoteHelp": {  };
  "dataPanel.title": {  };
  "dataPanel.retryRead": {  };
  "dataPanel.qualification": { p0: string };
  "dataPanel.filterPlaceholder": {  };
  "dataPanel.filterLabel": {  };
  "dataPanel.unknownFieldsDisclosure": { p0: number };
  "dataPanel.diagnosticCount": { p0: number };
  "dataPanel.draftApplyHelp": {  };
  "dataPanel.typesDisclosure": { p0: string };
  "dataPanel.ordinaryNote": {  };
  "dataPanel.unregisteredTypes": { p0: string };
  "dataPanel.applyTypes": {  };
  "dataPanel.readOnlyHelp": {  };
  "dataPanel.moreFields": {  };
  "dataPanel.unpinField": {  };
  "dataPanel.pinField": {  };
  "dataPanel.fieldWriteUnavailable": {  };
  "dataPanel.fillField": {  };
  "dataPanel.fieldChanged": {  };
  "dataPanel.fieldBindingChanged": {  };
  "dataPanel.discardFormChanges": {  };
  "dataPanel.setExplicitNone": {  };
  "dataPanel.noFilterMatch": {  };
  "dataPanel.noDeclaredFields": {  };
  "dataPanel.pinnedFields": {  };
  "dataPanel.compositionPending": {  };
  "dataPanel.editUnavailable": {  };
  "dataPanel.sourceBasisChanged": {  };
  "dataPanel.applied": {  };
  "schemaSettings.disclosure": {  };
  "schemaSettings.installScopeHelp": { p0: string };
  "schemaSettings.builtinDefault": {  };
  "schemaSettings.installed": {  };
  "schemaSettings.sourceLabel": {  };
  "schemaSettings.prepare": {  };
  "schemaSettings.contextChanged": {  };
  "schemaSettings.install": {  };
  "schemaSettings.installContextChanged": {  };
  "schemaSettings.installedNotice": {  };
  "schemaSettings.noExecutablePlan": {  };
  "quickCapture.title": {  };
  "quickCapture.openLibraryNoteForTemplate": {  };
  "quickCapture.templateWizardHelp": {  };
  "quickCapture.openTemplateWizard": {  };
  "quickCapture.optionalPlaceholder": {  };
  "quickCapture.requiredName": {  };
  "quickCapture.fillField": {  };
  "quickCapture.bodyHeading": {  };
  "quickCapture.clearAfterOpenHelp": {  };
  "quickCapture.createOpen": {  };
  "quickCapture.creationUnconfirmed": { p0: string };
  "quickCapture.submittedOpenPending": { p0: string };
  "quickCapture.createdOpened": {  };
  "quickCapture.createdWithNewInput": {  };
  "quickCapture.originalCreateRetainedSuffix": {  };
  "quickCapture.originalInputRetainedSuffix": {  };
  "definitionProposal.reservedStatus": {  };
  "definitionProposal.admittedStatus": {  };
  "definitionProposal.cancelledStatus": {  };
  "definitionProposal.recoveryPendingStatus": {  };
  "definitionProposal.notRegisteredStatus": {  };
  "definitionProposal.title": {  };
  "definitionProposal.cacheUnavailable": {  };
  "definitionProposal.persistBeforeSendFailed": {  };
  "definitionProposal.persistenceUnknown": {  };
  "definitionProposal.ownerMismatch": {  };
  "definitionProposal.labelInputLabel": {  };
  "definitionProposal.unreadableCache": {  };
  "definitionProposal.promotePlan": {  };
  "definitionProposal.ownerHelp": { p0: string };
  "definitionProposal.writableBodyRequired": {  };
  "definitionProposal.originalCheckRequired": {  };
  "definitionProposal.nextSaveCount": { p0: number };
  "definitionProposal.pickerLabel": {  };
  "definitionProposal.selectPlaceholder": {  };
  "definitionProposal.inspectOriginal": {  };
  "definitionProposal.retryOriginal": {  };
  "definitionProposal.invalidateOriginal": {  };
  "definitionProposal.originalIdentityHelp": {  };
  "definitionProposal.originalSummary": { p0: string; p1: string };
  "definitionProposal.uncheckedStatus": {  };
  "definitionProposal.sourceUnavailable": {  };
  "definitionProposal.definitionKeySummary": { p0: string; p1: string };
  "definitionProposal.compareDisclosure": {  };
  "definitionProposal.originalBasisHeading": {  };
  "definitionProposal.originalBasisUnavailable": {  };
  "definitionProposal.proposalSourceHeading": {  };
  "definitionProposal.currentDraftHeading": {  };
  "definitionProposal.associateOriginal": {  };
  "definitionProposal.associationBasisChanged": {  };
  "definitionProposal.associatedUnsaved": {  };
  "definitionProposal.proposalAlreadyPresent": {  };
  "definitionProposal.restoreApprovalLabel": {  };
  "definitionProposal.sameSourceApproval": {  };
  "definitionProposal.replaceSourceApproval": {  };
  "definitionProposal.restorePatch": {  };
  "definitionProposal.replaceDraft": {  };
  "definitionProposal.restoreBasisChanged": {  };
  "definitionProposal.registrationBasisChanged": {  };
  "definitionProposal.restoreReservationLimit": {  };
  "definitionProposal.restoredUnsaved": {  };
  "definitionProposal.creationUnavailable": {  };
  "definitionProposal.creationBasisChanged": {  };
  "definitionProposal.sourceChangedBeforeReserve": {  };
  "definitionProposal.originalRequestMissing": {  };
  "definitionProposal.insertedUnsaved": {  };
  "definitionProposal.originalCheckedNotApplied": {  };
  "personalInput.unknownOriginalRoute": {  };
  "personalInput.title": {  };
  "personalInput.help": {  };
  "personalInput.textLabel": {  };
  "personalInput.copyText": {  };
  "personalInput.textRetrieved": {  };
  "personalInput.originalSaveSummary": { p0: string; p1: string };
  "personalInput.resolveOriginalSave": {  };
  "personalInput.restoreDraft": {  };
  "personalInput.removeRetrieved": {  };
  "processingSettings.documentUnsupported": {  };
  "processingSettings.recoveryShapeInvalid": {  };
  "processingSettings.pendingOrDraftRequired": {  };
  "processingSettings.operationPending": {  };
  "processingSettings.confirmOriginalRequired": {  };
  "processingSettings.readOriginalRequired": {  };
  "processingSettings.noPendingOperation": {  };
  "processingSettings.noPrepareToRetry": {  };
  "processingSettings.noOperationToSettle": {  };
  "processingSettings.previewOriginalRequired": {  };
  "processingSettings.receiptMismatch": {  };
  "processingSettings.title": {  };
  "processingSettings.sourceLabel": {  };
  "processingSettings.languagesLabel": {  };
  "processingSettings.originalSummary": { p0: string; p1: string };
  "processingSettings.resultPending": {  };
  "processingSettings.loadedHelp": {  };
  "processingSettings.originalRequestRetainedSuffix": {  };
  "processingSettings.previewChanges": {  };
  "processingSettings.inspectOriginal": {  };
  "processingSettings.retryPrepare": {  };
  "processingSettings.settleRetainingInput": {  };
  "processingSettings.applyPreview": {  };
  "processingSettings.discardInput": {  };
  "processingSettings.previewRemoveDefaults": {  };
  "processingSettings.recoveryUnreadable": {  };
  "processingSettings.languageIndependenceHelp": {  };
  "hostedFields.fieldWriteUnauthorized": {  };
  "hostedFields.title": {  };
  "hostedFields.saveScopeHelp": {  };
  "hostedFields.pickerLabel": {  };
  "hostedFields.readField": {  };
  "hostedFields.queryFieldLabel": {  };
  "hostedFields.predicateLabel": {  };
  "hostedFields.predicatePlaceholder": {  };
  "hostedFields.queryTitle": {  };
  "hostedFields.runQuery": {  };
  "hostedFields.resultTableLabel": {  };
  "hostedFields.groupFallback": {  };
  "hostedFields.resultSummary": { p0: number; p1: string };
  "hostedFields.partialResultSuffix": {  };
  "hostedFields.nullCell": {  };
  "hostedFields.operationIncomplete": {  };
  "hostedFields.tagOperationMismatch": {  };
  "hostedFields.unreadableRecovery": {  };
  "hostedFields.pendingOriginalRead": {  };
  "hostedFields.readingField": {  };
  "hostedFields.pendingOriginalRequired": {  };
  "hostedFields.recoveredCompareRequired": {  };
  "hostedFields.fieldReadUnsaved": {  };
  "hostedFields.discardUnreadableRecovery": {  };
  "hostedFields.currentCell": { p0: string };
  "hostedFields.currentReadUnavailable": {  };
  "hostedFields.inputRetainedUnsaved": {  };
  "hostedFields.recoveryPersistenceFailed": {  };
  "hostedFields.inputLabel": {  };
  "hostedFields.setNull": {  };
  "hostedFields.unmatchedInputHelp": {  };
  "hostedFields.discardUnmatchedInput": {  };
  "hostedFields.inputIncomplete": {  };
  "hostedFields.completeInputBeforeStructure": {  };
  "hostedFields.readOnlyHelp": {  };
  "hostedFields.saveField": {  };
  "hostedFields.invalidInputRetained": {  };
  "hostedFields.rereadField": {  };
  "hostedFields.adoptCurrentBasis": {  };
  "hostedFields.basisConfirmed": {  };
  "hostedFields.inspectOriginal": {  };
  "hostedFields.createAssignTitle": {  };
  "hostedFields.newTagNameLabel": {  };
  "hostedFields.duplicateTagNames": { p0: number };
  "hostedFields.newTagParentLabel": {  };
  "hostedFields.tagTreeUnavailable": {  };
  "hostedFields.previewCreateAssign": {  };
  "hostedFields.unsavedInputBeforeTagCreation": {  };
  "hostedFields.originalTagStatus": { p0: string; p1: string };
  "hostedFields.authorizationCheckPending": {  };
  "hostedFields.commitOriginalCreateAssign": {  };
  "hostedFields.inspectOriginalCreateAssign": {  };
  "hostedFields.cancelOriginalCreateAssign": {  };
  "hostedFields.finishTagRecord": {  };
  "hostedFields.directAssignmentHelp": {  };
  "hostedFields.createAssignCommitted": {  };
  "hostedFields.createAssignPrepared": {  };
  "hostedFields.tagFactsChecked": {  };
  "hostedFields.originalSaved": {  };
  "hostedFields.originalEndedUncommitted": {  };
  "hostedFields.originalCancelled": {  };
  "hostedFields.originalUnconfirmed": {  };
  "hostedStructure.createKind": {  };
  "hostedStructure.moveKind": {  };
  "hostedStructure.trashKind": {  };
  "hostedStructure.restoreKind": {  };
  "hostedStructure.copyKind": {  };
  "hostedStructure.templateKind": {  };
  "hostedStructure.prepareOriginal": {  };
  "hostedStructure.coverageLabel": {  };
  "hostedStructure.plainTextMode": {  };
  "hostedStructure.typstMarkupMode": {  };
  "hostedStructure.kindLabel": {  };
  "hostedStructure.sourceLabel": {  };
  "hostedStructure.destinationLabel": {  };
  "hostedStructure.templateLabel": {  };
  "hostedStructure.trashOperationLabel": {  };
  "hostedStructure.titleLabel": {  };
  "hostedStructure.bodyLabel": {  };
  "hostedStructure.bodyModeLabel": {  };
  "hostedStructure.parametersLabel": {  };
  "hostedStructure.inputsLabel": {  };
  "hostedStructure.title": {  };
  "hostedStructure.authorizationHelp": {  };
  "hostedStructure.refreshCatalog": {  };
  "hostedStructure.restoreReceiptRequiredSuffix": {  };
  "hostedStructure.unavailableSuffix": {  };
  "hostedStructure.partialCatalog": {  };
  "hostedStructure.completeCatalog": {  };
  "hostedStructure.selectPlaceholder": {  };
  "hostedStructure.retainedSelection": { p0: string };
  "hostedStructure.retainedInput": { p0: string };
  "hostedStructure.recoveryReadOnly": {  };
  "hostedStructure.recoveryPersistenceFailed": {  };
  "hostedStructure.resultUnconfirmed": {  };
  "hostedStructure.captureTitle": {  };
  "hostedStructure.clearCapture": {  };
  "hostedStructure.captureUnavailable": {  };
  "hostedStructure.captureTypesLabel": {  };
  "hostedStructure.retainedType": { p0: string };
  "hostedStructure.requiredSuffix": {  };
  "hostedStructure.captureFieldLabel": { p0: string };
  "hostedStructure.setFieldNone": { p0: string };
  "hostedStructure.removeField": { p0: string };
  "hostedStructure.fillField": { p0: string };
  "hostedStructure.unmatchedField": { p0: string; p1: string };
  "hostedStructure.discardField": { p0: string };
  "hostedStructure.rawInputUnrepresentable": {  };
  "hostedStructure.inputIncomplete": {  };
  "hostedStructure.unmatchedRawInputHelp": {  };
  "hostedStructure.discardUnmatchedRaw": {  };
  "hostedStructure.invalidInputBeforePrepare": {  };
  "hostedStructure.requiredFieldsOrConflicts": {  };
  "hostedStructure.originalCommitted": {  };
  "hostedStructure.originalPrepared": {  };
  "hostedStructure.originalEnded": {  };
  "hostedStructure.originalPending": {  };
  "hostedStructure.unreadableRecovery": {  };
  "hostedStructure.discardRecovery": {  };
  "hostedStructure.originalTitle": {  };
  "hostedStructure.operationStatus": { p0: string };
  "hostedStructure.lossFallbackTitle": {  };
  "hostedStructure.acceptLossesLabel": {  };
  "hostedStructure.inputIntentChanged": {  };
  "hostedStructure.inspectOriginal": {  };
  "hostedStructure.retryOriginalPrepare": {  };
  "hostedStructure.commitOriginal": {  };
  "hostedStructure.commitEligibilityChanged": {  };
  "hostedStructure.acceptLossesRequired": {  };
  "hostedStructure.protectBasisChanged": {  };
  "hostedStructure.settleOriginal": {  };
  "hostedStructure.openAuthorizedResult": {  };
  "hostedStructure.committedOpenUnavailable": {  };
  "hostedStructure.clearEndedReceipt": {  };
  "recognition.purposeKeepOriginal": {  };
  "recognition.purposeExtractText": {  };
  "recognition.purposeEditableNote": {  };
  "recognition.statusQueued": {  };
  "recognition.statusProcessing": {  };
  "recognition.statusSelectedScopeComplete": {  };
  "recognition.statusPartialAcceptanceRequired": {  };
  "recognition.statusBlank": {  };
  "recognition.statusFailed": {  };
  "recognition.statusCancelled": {  };
  "recognition.statusInterrupted": {  };
  "recognition.statusPrepared": {  };
  "recognition.statusOriginalCommitted": {  };
  "recognition.statusOriginalNotRegistered": {  };
  "recognition.statusOriginalRecovering": {  };
  "recognition.statusOriginalEnded": {  };
  "recognition.fieldInvoiceNumber": {  };
  "recognition.fieldDate": {  };
  "recognition.fieldBuyerName": {  };
  "recognition.fieldBuyerTaxId": {  };
  "recognition.fieldSellerName": {  };
  "recognition.fieldSellerTaxId": {  };
  "recognition.fieldAmount": {  };
  "recognition.fieldTax": {  };
  "recognition.fieldTotalIncludingTax": {  };
  "recognition.fieldCurrency": {  };
  "recognition.fieldIssuingAuthority": {  };
  "recognition.fieldDocumentNumber": {  };
  "recognition.fieldPrimaryAddressees": {  };
  "recognition.schemeApplicable": {  };
  "recognition.schemeApplicabilityUnknown": {  };
  "recognition.schemeNotApplicable": {  };
  "recognition.schemeUnsupportedLayout": {  };
  "recognition.wordUnconvertedStructures": {  };
  "recognition.wordActiveContentNotRun": {  };
  "recognition.wordStylesUncertain": {  };
  "recognition.wordNumberingUncertain": {  };
  "recognition.fieldCandidateUnconfirmed": {  };
  "recognition.fieldMissing": {  };
  "recognition.fieldDuplicateCandidates": {  };
  "recognition.fieldAmbiguous": {  };
  "recognition.fieldParseFailed": {  };
  "recognition.issueInterruptedCheckpoints": {  };
  "recognition.issuePageUnprocessed": {  };
  "recognition.issueLowConfidence": {  };
  "recognition.issueNoTextInNonblankRegion": {  };
  "recognition.issueUnmappedPdfCharacters": {  };
  "recognition.issueCrossBoundaryText": {  };
  "recognition.issueImageBudget": {  };
  "recognition.issueNestedImageGeometry": {  };
  "recognition.issueInvoiceTotalsAmbiguous": {  };
  "recognition.issueMultipleInvoiceNumbers": {  };
  "recognition.issueCurrencyMissing": {  };
  "recognition.issueInvoiceTotalMismatch": {  };
  "recognition.issueFieldsAndStructureNeedReview": {  };
  "recognition.issuePartialSourceScope": {  };
  "recognition.processingPurposeAria": {  };
  "recognition.formatPng": {  };
  "recognition.formatJpeg": {  };
  "recognition.formatOfficialDocx": {  };
  "recognition.formatAria": {  };
  "recognition.originalAria": {  };
  "recognition.modelSetAria": {  };
  "recognition.noSpecializedScheme": {  };
  "recognition.schemeAria": {  };
  "recognition.notDeclared": {  };
  "recognition.languageChinese": {  };
  "recognition.languageEnglish": {  };
  "recognition.sourceLanguage": {  };
  "recognition.scriptSimplified": {  };
  "recognition.scriptTraditional": {  };
  "recognition.scriptLatin": {  };
  "recognition.sourceScript": {  };
  "recognition.regionUnknown": {  };
  "recognition.regionMainlandChina": {  };
  "recognition.regionTaiwanChina": {  };
  "recognition.regionHongKongChina": {  };
  "recognition.regionUnitedStates": {  };
  "recognition.sourceRegion": {  };
  "recognition.pagesAria": {  };
  "recognition.rectangleAria": {  };
  "recognition.methodAutoFull": {  };
  "recognition.methodTextLayerOnly": {  };
  "recognition.methodExplicitOcr": {  };
  "recognition.pageRegionMethodAria": {  };
  "recognition.rotationNone": {  };
  "recognition.rotationClockwiseNinety": {  };
  "recognition.rotationClockwiseTwoSeventy": {  };
  "recognition.rotationAria": {  };
  "recognition.layoutAutomatic": {  };
  "recognition.layoutSparseText": {  };
  "recognition.layoutTextBlock": {  };
  "recognition.layoutSingleLine": {  };
  "recognition.layoutAria": {  };
  "recognition.dpiAria": {  };
  "recognition.newNoteParent": {  };
  "recognition.newNoteName": {  };
  "recognition.chooseAuthorizedEmptySlot": {  };
  "recognition.fixedImportSlotAria": {  };
  "recognition.startJob": {  };
  "recognition.inspectOriginalOnly": {  };
  "recognition.inspectJob": {  };
  "recognition.cancelJob": {  };
  "recognition.prepareReviewedImport": {  };
  "recognition.downloadExtractedText": {  };
  "recognition.downloadProvenanceAndLosses": {  };
  "recognition.title": {  };
  "recognition.purposeLabel": {  };
  "recognition.formatLabel": {  };
  "recognition.chooseOriginalLabel": {  };
  "recognition.modelsLabel": {  };
  "recognition.pagesLabel": {  };
  "recognition.rectangleLabel": {  };
  "recognition.methodLabel": {  };
  "recognition.rotationLabel": {  };
  "recognition.layoutLabel": {  };
  "recognition.schemeLabel": {  };
  "recognition.hostedEmptySlotLabel": {  };
  "recognition.regionDetailsTitle": {  };
  "recognition.regionDetailsHelp": {  };
  "recognition.addRegion": {  };
  "recognition.reviewOriginalHelp": {  };
  "recognition.downloadVersusReviewHelp": {  };
  "recognition.closeRetainingReview": {  };
  "recognition.originalIdNotDurable": {  };
  "recognition.originalIdStorageRejected": {  };
  "recognition.recoveryIdRemovalRejected": {  };
  "recognition.authorizedContextRequired": {  };
  "recognition.capabilitiesUnconfirmed": {  };
  "recognition.noInstalledModels": {  };
  "recognition.slotCannotCreateSuffix": {  };
  "recognition.authorizedFixedEmptySlotRequired": {  };
  "recognition.authorizedLocalNoteRequired": {  };
  "recognition.regionLegend": { p0: number };
  "recognition.regionNamePlaceholder": {  };
  "recognition.regionNameAria": { p0: number };
  "recognition.regionPagePlaceholder": {  };
  "recognition.regionPageAria": { p0: number };
  "recognition.regionCoordinatesPlaceholder": {  };
  "recognition.regionCoordinatesAria": { p0: number };
  "recognition.methodAutoShort": {  };
  "recognition.regionMethodAria": { p0: number };
  "recognition.regionRotationLabel": {  };
  "recognition.regionRotationAria": { p0: number };
  "recognition.regionLayoutLabel": {  };
  "recognition.automatic": {  };
  "recognition.regionLayoutBlock": {  };
  "recognition.regionLayoutLine": {  };
  "recognition.regionLayoutAria": { p0: number };
  "recognition.regionScaleLabel": {  };
  "recognition.regionScaleOriginal": {  };
  "recognition.regionScaleThreeQuarters": {  };
  "recognition.regionScaleHalf": {  };
  "recognition.regionScaleAria": { p0: number };
  "recognition.removeRegion": { p0: number };
  "recognition.explicitPageRectangleRequired": { p0: number };
  "recognition.regionPageLimit": {  };
  "recognition.regionNameInvalid": {  };
  "recognition.regionRectangleRequired": { p0: string };
  "recognition.overlappingRegions": { p0: number };
  "recognition.regionPageNotSelected": {  };
  "recognition.inputsChangedNewJobRequired": {  };
  "recognition.originalFileInvalid": {  };
  "recognition.originalReadSummary": { p0: string; p1: number; p2: string };
  "recognition.dpiInvalid": {  };
  "recognition.regionRequiredForProcessingOptions": {  };
  "recognition.docxSchemeRequired": {  };
  "recognition.modelsUnavailable": {  };
  "recognition.originalReadRequired": {  };
  "recognition.inspectingOriginal": {  };
  "recognition.backgroundRequested": {  };
  "recognition.originalDigestMismatch": {  };
  "recognition.jobSummary": { p0: string; p1: string; p2: string; p3: string };
  "recognition.confirmationExpiredSuffix": {  };
  "recognition.interruptedCheckpointTitle": {  };
  "recognition.interruptedCheckpointHelp": {  };
  "recognition.checkpointPageSummary": { p0: string; p1: string; p2: string };
  "recognition.frozenSelectionFallback": {  };
  "recognition.none": {  };
  "recognition.unprocessedPages": { p0: string };
  "recognition.noAdditionalMissingPages": {  };
  "recognition.pageStatus": { p0: number; p1: string };
  "recognition.pageUnprocessedInterrupted": {  };
  "recognition.originalRegionStatus": { p0: string; p1: string };
  "recognition.checkpointTextAria": { p0: string };
  "recognition.readOnlyJobNoPreview": {  };
  "recognition.loadingOriginalPage": { p0: number };
  "recognition.originalPreviewIdentityUnconfirmed": {  };
  "recognition.originalPreviewDimensionsMismatch": {  };
  "recognition.originalPageAlt": { p0: number };
  "recognition.canvasUnavailable": {  };
  "recognition.originalRegionMappingUnproven": {  };
  "recognition.originalPageTitle": { p0: number };
  "recognition.originalDigestAndAnnotations": { p0: string };
  "recognition.noteProposalTitle": {  };
  "recognition.evidenceScopeSummary": { p0: string; p1: string; p2: string };
  "recognition.docxStructuralBlocks": {  };
  "recognition.undoReview": {  };
  "recognition.redoReview": {  };
  "recognition.compareOriginalPage": {  };
  "recognition.pageDimensionsStatus": { p0: number; p1: string; p2: string; p3: string; p4: string };
  "recognition.applyPageReadingOrder": {  };
  "recognition.regionEvidenceSummary": { p0: string; p1: string; p2: string; p3: string };
  "recognition.textLayer": {  };
  "recognition.readingOrderBlockSummary": { p0: number; p1: string; p2: string };
  "recognition.pageLabel": { p0: number };
  "recognition.wordBlockLabel": { p0: number };
  "recognition.viewOriginalText": {  };
  "recognition.reviewTextAria": { p0: string };
  "recognition.editableReviewTextHelp": {  };
  "recognition.retainTextBlock": { p0: string };
  "recognition.moveBlockUp": {  };
  "recognition.moveBlockDown": {  };
  "recognition.moveTextBlockAria": { p0: string; p1: string };
  "recognition.locateOriginalRegion": { p0: string };
  "recognition.headerFooterCandidateHelp": {  };
  "recognition.tableCandidateSummary": { p0: number; p1: string };
  "recognition.tableCandidateLimitations": {  };
  "recognition.tableCellAria": { p0: number; p1: number; p2: number };
  "recognition.acceptTable": { p0: number };
  "recognition.schemeFieldReviewHelp": { p0: string; p1: string };
  "recognition.noCompatibleTargetField": {  };
  "recognition.chooseOriginalCandidate": {  };
  "recognition.fieldCandidateAria": { p0: string };
  "recognition.fieldReviewValueAria": { p0: string };
  "recognition.unmappedReviewOnly": {  };
  "recognition.targetFieldChoice": { p0: string; p1: string; p2: string };
  "recognition.fieldMappingAria": { p0: string };
  "recognition.manualFieldCorrection": { p0: string };
  "recognition.originalCandidatesLabel": {  };
  "recognition.reviewedValueLabel": {  };
  "recognition.formalFieldMappingLabel": {  };
  "recognition.candidateSourceSummary": { p0: string; p1: string; p2: string };
  "recognition.numberingKeep": {  };
  "recognition.numberingRemoveConfirmed": {  };
  "recognition.numberingRenumberConfirmed": {  };
  "recognition.numberingAria": {  };
  "recognition.numberingLabel": {  };
  "recognition.confirmOfficialStructure": { p0: string; p1: string };
  "recognition.issueOriginalBlockSuffix": { p0: string };
  "recognition.issueContentKindsSuffix": { p0: string };
  "recognition.wordGeometryUnverified": {  };
  "recognition.acceptPartialScope": {  };
  "recognition.confirmOriginalAndLosses": {  };
  "recognition.confirmField": { p0: string };
  "recognition.jobNotFinished": {  };
  "recognition.reviewRequired": {  };
  "recognition.tableTextSelectedAgain": {  };
  "recognition.recoveryUnreadable": {  };
  "recognition.originalImportTitle": {  };
  "recognition.unknownInspectOriginalFirst": {  };
  "recognition.notInspectedYet": {  };
  "recognition.frozenSlotTarget": { p0: string };
  "recognition.frozenLocalTarget": { p0: string; p1: string };
  "recognition.currentLibrary": {  };
  "recognition.newResource": {  };
  "recognition.frozenConfirmedFieldsTitle": {  };
  "recognition.fieldColumn": {  };
  "recognition.formalFieldTarget": { p0: string; p1: string };
  "recognition.unmappedContentOnly": {  };
  "recognition.manualCorrectionRecordedSuffix": {  };
  "recognition.originalCandidateMatchedSuffix": {  };
  "recognition.viewFrozenScope": {  };
  "recognition.viewFrozenNativeSource": {  };
  "recognition.inspectOriginalImport": {  };
  "recognition.acceptFrozenPlanLosses": {  };
  "recognition.commitSameImportPlan": {  };
  "recognition.importCommittedHelp": {  };
  "recognition.openAuthorizedNewNote": {  };
  "recognition.finishAndStartAnother": {  };
  "recognition.cancelUncommittedPlan": {  };
  "recognition.textDeliveryUnavailable": {  };
  "recognition.downloadJobMismatch": {  };
  "recognition.provenanceUnverifiable": {  };
  "recognition.extractedTextFormatUnconfirmed": {  };
  "recognition.deliveryDigestMismatch": {  };
  "recognition.provenanceOriginalMismatch": {  };
  "recognition.runtimeSummary": { p0: string; p1: string };
  "recognition.executorHosted": {  };
  "recognition.executorLocal": {  };
  "recognition.dependenciesAvailable": {  };
  "recognition.dependenciesUnavailable": {  };
  "recognition.checkingDependencies": {  };
  "recognition.selectedOriginalSummary": { p0: string; p1: number; p2: string; p3: string };
  "recognition.selectedRegionSuffix": { p0: string };
  "recognition.wholePagesSuffix": {  };
  "recognition.pageMemoryScopeHelp": {  };
  "recognition.keepOriginalSkipRecognition": {  };
  "recognition.recognizeWithNewJob": {  };
  "office.fileBudgetExceeded": { p0: string };
  "office.fileReadFailed": {  };
  "office.fileBytesIncomplete": {  };
  "office.lossCount": { p0: number };
  "office.noReportedLosses": {  };
  "office.viewServerConversionDetails": {  };
  "office.viewExactOutputPreview": {  };
  "office.previewTitle": {  };
  "office.previewBody": {  };
  "office.previewNativeSource": {  };
  "office.previewDescription": {  };
  "office.previewOriginal": {  };
  "office.previewProposed": {  };
  "office.frozenQuerySummary": { p0: number; p1: string };
  "office.queryIncompleteSuffix": {  };
  "office.frozenQueryPreviewAria": {  };
  "office.cellAbsent": {  };
  "office.cellNone": {  };
  "office.cellInvalid": {  };
  "office.cellUnavailable": {  };
  "office.serverCapabilitiesMissing": {  };
  "office.checkingAudienceAndCatalog": {  };
  "office.catalogIncomplete": {  };
  "office.requestRecovered": {  };
  "office.panelTitle": {  };
  "office.panelHelp": {  };
  "office.recoveryNotWritable": {  };
  "office.recoveryQuotaFailure": {  };
  "office.recoveryWritePaused": {  };
  "office.operationIncomplete": {  };
  "office.authorizationChanged": {  };
  "office.serverCapabilitiesIncomplete": {  };
  "office.serverSoftwareRechecked": {  };
  "office.serverExecutionHelp": {  };
  "office.importBackendLabel": {  };
  "office.outputBackendLabel": {  };
  "office.chooseServerBackend": {  };
  "office.noServerBackend": {  };
  "office.selectedBackendUnavailable": {  };
  "office.backendCallable": { p0: string };
  "office.backendRoundtripUnverifiedSuffix": {  };
  "office.legacyImportIntermediateHelp": {  };
  "office.legacyOutputIntermediateHelp": {  };
  "office.recheckServerSoftware": {  };
  "office.conversionCancellationRequested": {  };
  "office.cancellationUnconfirmed": {  };
  "office.outputStillGenerating": {  };
  "office.outputUnconfirmed": {  };
  "office.outputCancelled": {  };
  "office.outputPrepared": {  };
  "office.outputConfirmed": {  };
  "office.outputFailed": {  };
  "office.outputInvalidated": {  };
  "office.outputNotRegistered": {  };
  "office.outputBackendUnavailable": {  };
  "office.openAuthorizedBodyRequired": {  };
  "office.savedBodyRequiredForReview": {  };
  "office.draftSessionUnavailable": {  };
  "office.bodyChangedDuringRegistration": {  };
  "office.embeddedQueryResultMissing": {  };
  "office.inputChangedDuringFreeze": {  };
  "office.templateQueryRequired": {  };
  "office.templateFieldTargetUnavailable": {  };
  "office.fieldOnlyTemplateHasNoBody": {  };
  "office.templateFrozenQueryRequired": {  };
  "office.fieldQueryOrBindingRequired": {  };
  "office.fieldTargetUnavailable": {  };
  "office.authorizedWorkRequired": {  };
  "office.bibliographyTargetUnavailable": {  };
  "office.wholeLibraryAuthorizationRequired": {  };
  "office.acceptOutputLossesRequired": {  };
  "office.downloadDigestMismatch": {  };
  "office.downloadComplete": {  };
  "office.wordImportCommitted": {  };
  "office.wordImportPrepared": {  };
  "office.wordImportEnded": {  };
  "office.wordImportUnconfirmed": {  };
  "office.emptyWordTargetRequired": {  };
  "office.importBackendUnavailable": {  };
  "office.docxImportUnauthorized": {  };
  "office.captionAnalysisIncomplete": {  };
  "office.captionsInspected": {  };
  "office.captionFallbackHelp": { p0: string };
  "office.captionInspectionIncomplete": {  };
  "office.acceptImportLossesRequired": {  };
  "office.recoveryUnreadable": {  };
  "office.discardUnreadableRecovery": {  };
  "office.outputSectionTitle": {  };
  "office.formatDocx": {  };
  "office.formatDoc": {  };
  "office.formatWps": {  };
  "office.formatXlsx": {  };
  "office.formatPdfDraft": {  };
  "office.formatBibtex": {  };
  "office.formatCslJson": {  };
  "office.formatRis": {  };
  "office.formatSavedWholeLibrary": {  };
  "office.originalWholeLibrarySelectionUnavailable": {  };
  "office.outputFormatAria": {  };
  "office.originalSelectionOutsideCatalog": {  };
  "office.wordOutputTargetAria": {  };
  "office.wordReviewModeAria": {  };
  "office.reviewBodyOnly": {  };
  "office.reviewWithComments": {  };
  "office.reviewWithPendingRevisions": {  };
  "office.includeResolvedComments": {  };
  "office.reviewSavedBodyHelp": {  };
  "office.templateFrozenQueryAria": {  };
  "office.chooseDisplayedAuthorizedQuery": {  };
  "office.authorizedFieldQuery": {  };
  "office.queryIncompleteDotSuffix": {  };
  "office.chooseDisplayedFieldQuery": {  };
  "office.originalResult": {  };
  "office.queryRowCount": { p0: number };
  "office.originalQueryResultOption": {  };
  "office.excelFrozenQueryAria": {  };
  "office.wholeLibrarySavedScopeHelp": {  };
  "office.wholeLibraryExportUnauthorized": {  };
  "office.bibliographyScopeAria": {  };
  "office.bibliographyCitedWorks": {  };
  "office.bibliographyChooseAuthorizedWorks": {  };
  "office.originalWorkUnavailable": { p0: string };
  "office.removeOriginalWork": { p0: string };
  "office.bibliographyPublicationOnlyHelp": {  };
  "office.originalTargetUnavailable": {  };
  "office.bodyTargetAria": {  };
  "office.bibliographyBodyBasisAria": {  };
  "office.bodyBasisCurrentDraft": {  };
  "office.bodyBasisSaved": {  };
  "office.includeFrozenEmbeddedQueries": {  };
  "office.embeddedQueryFreezeHelp": {  };
  "office.stylePolicyAria": {  };
  "office.styleTemplate": {  };
  "office.styleSource": {  };
  "office.templateUploadAria": {  };
  "office.templateInspected": {  };
  "office.templateName": { p0: string };
  "office.removeTemplate": {  };
  "office.templateKeepOriginal": {  };
  "office.templateFixedText": {  };
  "office.templateFrozenQuery": {  };
  "office.templateAuthorizedField": {  };
  "office.templateSlotAria": { p0: string };
  "office.templateSlotUnsupported": {  };
  "office.templateTextAria": { p0: string };
  "office.templateFieldAria": { p0: string };
  "office.templateFieldHelp": {  };
  "office.fieldOutputTargetAria": {  };
  "office.prepareOutput": {  };
  "office.originalOutputTitle": {  };
  "office.cachedOutputHelp": {  };
  "office.outputFileSummary": { p0: string; p1: string };
  "office.acceptOutputLosses": {  };
  "office.confirmOutput": {  };
  "office.inspectOriginalOutput": {  };
  "office.downloadConfirmedOutput": {  };
  "office.outputDownloadUnauthorized": {  };
  "office.cancelExternalOutput": {  };
  "office.prepareNewOutput": {  };
  "office.wordImportTitle": {  };
  "office.wordImportFormatAria": {  };
  "office.formatDocxImport": {  };
  "office.existingDocumentSuffix": {  };
  "office.originalImportTargetOutsideCatalog": {  };
  "office.wordImportTargetAria": {  };
  "office.wordTargetUnauthorized": {  };
  "office.wordOriginalAria": {  };
  "office.wordOriginalRead": {  };
  "office.retainedOriginalName": { p0: string };
  "office.inspectWordCaptions": {  };
  "office.captionChoicesIncomplete": {  };
  "office.prepareWordImport": {  };
  "office.originalWordImportTitle": {  };
  "office.wordOriginalName": { p0: string };
  "office.cachedImportHelp": {  };
  "office.acceptWordImportLosses": {  };
  "office.commitWordImport": {  };
  "office.inspectOriginalWordImport": {  };
  "office.finishOriginalWordImport": {  };
  "office.cancelExternalImport": {  };
  "office.prepareAnotherWordImport": {  };
  "office.captionMappingHelp": {  };
  "office.captionCandidateCount": { p0: number };
  "office.captionBlockSummary": { p0: number; p1: string };
  "office.captionObjectAria": { p0: number };
  "office.chooseCaptionObject": {  };
  "office.captionObjectChoice": { p0: number; p1: string };
  "office.captionKindAria": { p0: number };
  "office.chooseCaptionKind": {  };
  "office.captionPositionAria": { p0: number };
  "office.chooseCaptionPosition": {  };
  "office.captionAboveObject": {  };
  "office.captionBelowObject": {  };
  "office.captionTextAria": { p0: number };
  "office.confirmCaptionMapping": { p0: number };
  "media.exactThumbnailAria": { p0: string };
  "media.generatingPreview": {  };
  "media.thumbnailDeliveryMismatch": {  };
  "media.thumbnailImageDimensionsMismatch": {  };
  "media.thumbnailPdfPageCountMismatch": {  };
  "media.thumbnailPdfCoordinatesMismatch": {  };
  "media.firstPageAlt": { p0: string };
  "media.thumbnailUnsupported": {  };
  "media.previewFailed": {  };
  "media.loadingResourceList": {  };
  "media.saveExactCopy": {  };
  "media.registeredResourceAria": {  };
  "media.refreshResources": {  };
  "media.importFileAria": {  };
  "media.importBudgetExceeded": {  };
  "media.importResource": {  };
  "media.resourceReadIncomplete": {  };
  "media.readOnlyExactVersion": {  };
  "media.chooseVersionAndTarget": {  };
  "media.rectangleSummary": { p0: string; p1: string; p2: string; p3: string; p4: string; p5: string; p6: string };
  "media.pdfOriginalOriginUnits": {  };
  "media.originalPixels": {  };
  "media.intervalSummary": { p0: string; p1: string; p2: string; p3: string; p4: string };
  "media.pageLabel": { p0: string };
  "media.viewAuthorizationChanged": {  };
  "media.chooseNoteResource": {  };
  "media.versionUnadmittedSuffix": {  };
  "media.chooseResourceToRead": {  };
  "media.noRegisteredResources": {  };
  "media.resourceOutsideAuthorizedManifest": {  };
  "media.exactVersionMissing": {  };
  "media.loadingExactVersion": {  };
  "media.deliveryManifestMismatch": {  };
  "pdfEvidence.citingNotes": {  };
  "pdfEvidence.none": {  };
  "pdfEvidence.partial": {  };
  "pdfEvidence.pageText": {  };
  "pdfEvidence.textLimit": {  };
  "pdfEvidence.label": { name: string; page: number };
  "pdfEvidence.copy": {  };
  "pdfEvidence.insert": {  };
  "pdfEvidence.inserted": {  };
  "pdfEvidence.copied": {  };
  "pdfEvidence.alreadyInserted": {  };
  "media.exactVersionOpened": { p0: string };
  "media.surfaceSummary": { p0: string; p1: string; p2: string; p3: string };
  "media.pdfUnrotatedUnits": {  };
  "media.rectangleLeft": {  };
  "media.rectangleTop": {  };
  "media.rectangleWidth": {  };
  "media.rectangleHeight": {  };
  "media.rectangleSelectionHelp": { p0: string };
  "media.pixelPreview": {  };
  "media.unrotatedPdfPage": {  };
  "media.imageMetadataMismatch": {  };
  "media.pdfPageCountMismatch": {  };
  "media.pdfPageAria": {  };
  "media.pdfGeometryMismatch": {  };
  "media.unrotatedPdfAlt": { p0: string; p1: number };
  "media.viewerRetired": {  };
  "media.decodeFailed": {  };
  "media.timelineTimebaseMismatch": {  };
  "media.videoDimensionsMismatch": {  };
  "media.readOnlyTimelineSummary": { p0: string; p1: string; p2: string; p3: string; p4: string };
  "media.videoPixelDimensionsSuffix": { p0: string; p1: string };
  "media.startTick": {  };
  "media.setStartFromPlayer": {  };
  "media.endTick": {  };
  "media.setEndFromPlayer": {  };
  "media.playerTickHelp": {  };
  "media.playPause": {  };
  "media.currentVideoTickAria": {  };
  "media.videoPositionLabel": {  };
  "media.exactRegionUnavailable": {  };
  "hostedMedia.resourcePickerAria": {  };
  "hostedMedia.catalogCoverageAria": {  };
  "hostedMedia.title": {  };
  "hostedMedia.authorizationHelp": {  };
  "hostedMedia.refreshCatalog": {  };
  "hostedMedia.resourceUnavailable": {  };
  "hostedMedia.catalogScopeMissing": {  };
  "hostedMedia.chooseAuthorizedResource": {  };
  "hostedMedia.trashReadOnlySuffix": {  };
  "hostedMedia.unavailableSuffix": {  };
  "hostedMedia.catalogPartial": {  };
  "hostedMedia.catalogExplicitScopeHelp": {  };
  "hostedMedia.catalogEmptyComplete": {  };
  "hostedMedia.resolvingStableReference": {  };
  "hostedMedia.stableReferenceResolved": {  };
  "hostedMedia.selectionUnavailable": {  };
  "hostedMedia.originalVersionChanged": {  };
  "hostedMedia.viewerRequestMismatch": {  };
  "hostedMedia.downloadUnauthorized": {  };
  "hostedMedia.viewContextChanged": {  };
  "hostedMedia.blobValidationFailed": {  };
  "hostedMedia.downloadComplete": {  };
  "hostedMedia.trashAnnotationDisabledSuffix": {  };
  "hostedMedia.downloadExactResource": {  };
  "hostedMedia.readAnnotationDiscussion": {  };
  "syncPanel.recoveryRecordUnreadable": {  };
  "syncPanel.title": {  };
  "syncPanel.rootLabel": {  };
  "syncPanel.pairIdentityLabel": {  };
  "syncPanel.transportLabel": {  };
  "syncPanel.originalOperationLabel": {  };
  "syncPanel.receivedHistoryLabel": {  };
  "syncValidation.pairIdentityRequired": {  };
  "syncValidation.localRootRequired": {  };
  "syncPanel.working": {  };
  "syncPanel.actionComplete": {  };
  "syncPanel.originalRetainedSuffix": {  };
  "syncValidation.objectsRequired": {  };
  "syncValidation.originalOperationPending": {  };
  "syncValidation.reviewBasisChanged": {  };
  "syncPanel.commonBase": {  };
  "syncPanel.historyVersion": {  };
  "syncPanel.version": {  };
  "syncPanel.readFile": { p0: string };
  "syncPanel.filePreviewUnavailable": { p0: number };
  "syncPanel.previewBranchAdoption": {  };
  "syncPanel.branchAdoptionHelp": {  };
  "syncPanel.reviewVersionSemantics": {  };
  "syncPanel.objectHistoryTitle": { p0: string };
  "syncPanel.receivedHistoryHelp": {  };
  "syncPanel.receivedRecordsAdmitted": {  };
  "syncPanel.receivedRecordsPartial": {  };
  "syncPanel.reloadHistoryFirstPage": {  };
  "syncPanel.noReceivedHistory": {  };
  "syncPanel.admittedStatus": {  };
  "syncPanel.installedSuffix": {  };
  "syncPanel.notInstalledSuffix": {  };
  "syncPanel.viewHistoryVersion": { p0: string };
  "syncPanel.nextHistoryPage": {  };
  "syncPanel.replicaSummary": { p0: string; p1: string; p2: number; p3: number };
  "syncPanel.partialReplica": {  };
  "syncPanel.completeReplica": {  };
  "syncPanel.notEnabledHelp": {  };
  "syncPanel.readLocalStatus": {  };
  "syncPanel.enable": {  };
  "syncPanel.refreshSavedVersions": {  };
  "syncPanel.receiveDirectory": {  };
  "syncPanel.exportObjects": {  };
  "syncPanel.previewApply": {  };
  "syncPanel.previewClone": {  };
  "syncPanel.previewExternalAdoption": {  };
  "syncPanel.reviewSelectedSemantics": {  };
  "syncPanel.receivedSummary": { p0: number; p1: number };
  "syncPanel.receiveScopeHelp": {  };
  "syncPanel.unsettledCommitCount": { p0: number };
  "syncPanel.historicalDependencyHelp": {  };
  "syncPanel.installedVersionSummary": { p0: string; p1: string };
  "syncPanel.notInstalled": {  };
  "syncPanel.conflictBranchesSuffix": {  };
  "syncPanel.viewVersion": { p0: string };
  "syncPanel.viewBase": { p0: string };
  "syncPanel.viewAllReceivedHistory": {  };
  "syncPanel.originalOperationTitle": { p0: string };
  "syncPanel.targetSummary": { p0: string; p1: string };
  "syncPanel.externalAdoptionHelp": {  };
  "syncPanel.checkedInstalledObjects": {  };
  "syncPanel.fileByteSummary": { p0: string; p1: number };
  "syncPanel.nonUtf8OriginalBytes": {  };
  "syncPanel.externalRemovalsHelp": {  };
  "syncPanel.revalidationOriginalHelp": {  };
  "syncPanel.explicitRepairTitle": { p0: string; p1: string };
  "syncPanel.originalBinaryBytes": {  };
  "syncPanel.planChangeSummary": { p0: string; p1: string; p2: number };
  "syncPanel.inspectOriginal": {  };
  "syncPanel.retryOriginalPrepare": {  };
  "syncPanel.confirmPreview": {  };
  "syncPanel.finishConfirmed": {  };
  "syncPanel.discardLocalPreview": {  };
  "syncPanel.discardPreviewHelp": {  };
  "syncPanel.cancelUnstartedProposal": {  };
  "syncPanel.partialRecoveryHelp": {  };
  "syncPanel.close": {  };
  "syncPanel.replicaIsolationHelp": {  };
  "syncPanel.readOriginalOperation": {  };
  "syncValidation.receivedBasisRetired": {  };
  "syncValidation.exactReceivedBranchRequired": {  };
  "syncValidation.branchSelectionRequired": {  };
  "syncValidation.repairSourceUnavailable": {  };
  "syncValidation.fileDigestMismatch": {  };
  "syncValidation.selectionChangedDuringRead": {  };
  "syncValidation.repairFileNotInBranch": {  };
  "syncValidation.repairInputChanged": {  };
  "syncValidation.revalidationObjectsRequired": {  };
  "syncValidation.reviewOperationMismatch": {  };
  "syncValidation.reviewSelectionMismatch": {  };
  "syncValidation.reviewInputMismatch": {  };
  "syncValidation.reviewVersionsIncomplete": {  };
  "syncValidation.reviewCutInvalid": {  };
  "syncValidation.semanticDependenciesRequired": {  };
  "syncValidation.reviewOperationExpired": {  };
  "history.availableSource": {  };
  "history.missingSource": {  };
  "history.unreadableSource": {  };
  "history.invalidRecord": {  };
  "history.localTitle": {  };
  "history.close": {  };
  "history.localScopeHelp": {  };
  "history.refresh": {  };
  "history.savedVersionsHeading": {  };
  "history.comparisonBasisLegend": {  };
  "history.currentSavedChoice": {  };
  "history.currentDraftChoice": {  };
  "history.compareSelected": {  };
  "history.restoreSelected": {  };
  "history.reading": {  };
  "history.comparisonChoiceRequired": {  };
  "history.draftSnapshotFixed": {  };
  "history.knownTimeRange": { p0: string; p1: string };
  "history.retentionSummary": { p0: number; p1: number; p2: string };
  "history.retentionUnknownHelp": {  };
  "history.externalChangesHelp": {  };
  "history.commitOrderUnknown": {  };
  "history.commitSequence": { p0: number };
  "history.currentSavedAriaSuffix": {  };
  "history.currentSavedSuffix": {  };
  "history.noRetainedRecords": {  };
  "history.selectedUnavailable": {  };
  "history.selectRecordHelp": {  };
  "history.sourceMetadata": { p0: string; p1: string; p2: string };
  "history.selectedSavedSourceHeading": {  };
  "reviewChange.previous": {  };
  "reviewChange.next": {  };
  "reviewChange.draft": {  };
  "reviewChange.disk": {  };
  "reviewChange.position": { index: number; count: number };
  "reviewChange.sources": {  };
  "reviewChange.manual": {  };
  "queryHit.invalidNeedle": {  };
  "queryHit.open": {  };
  "queryHit.empty": {  };
  "queryHit.limited": {  };
  "queryHit.changed": {  };
  "history.sourceOnlyHelp": {  };
  "history.fixedSavedHeading": {  };
  "history.fixedDraftHeading": { p0: number };
  "history.equalSources": {  };
  "history.differentSources": {  };
  "history.selectedHistoryHeading": {  };
  "history.comparisonMetadata": { p0: string; p1: string; p2: string };
  "history.unsavedSnapshotSuffix": {  };
  "history.fixedComparisonSuffix": {  };
  "history.protectedDraftCount": { p0: number };
  "history.protectedDraftHelp": {  };
  "history.protectedDraftSummary": { p0: number; p1: string };
  "history.unknownDraftBaseSuffix": {  };
  "history.protectedDraftHeading": {  };
  "history.viewOriginalDraftBase": {  };
  "history.originalSavedBaseHeading": {  };
  "history.committedResultUnavailable": {  };
  "history.originalNotRegistered": {  };
  "history.originalRecoveryPending": {  };
  "history.originalResultUnknown": {  };
  "history.originalOperationSummary": { p0: string; p1: string };
  "history.inspectOriginal": {  };
  "history.retryOriginal": {  };
  "history.retryReceiptDelivery": {  };
  "history.savedReceiptDeliveryPending": {  };
  "history.restoreDialogTitle": {  };
  "history.restoreScopeHelp": {  };
  "history.restoreBasisSummary": { p0: string; p1: string };
  "history.restoreComparisonDisclosure": {  };
  "history.restoreSourceHeading": {  };
  "history.currentSavedSourceHeading": {  };
  "history.protectDraftLabel": {  };
  "history.protectDraftChoice": {  };
  "history.dirtyDraftProtectionRequired": {  };
  "history.cleanDraftProtectionHelp": {  };
  "history.confirmRestore": {  };
  "history.cancelRestoreDialog": {  };
  "history.restoreSaved": {  };
  "history.savedRefreshFailedPrefix": {  };
  "history.savedDeliveryFailedPrefix": {  };
  "history.committedResultPending": {  };
  "history.originalResolved": {  };
  "history.rejectedOriginalEnded": {  };
  "history.originalReceiptPending": {  };
  "history.admittedLocalNoteRequired": {  };
  "hostedHistory.notRegisteredStatus": {  };
  "hostedHistory.notCommittedStatus": {  };
  "hostedHistory.committedStatus": {  };
  "hostedHistory.recoveryPendingStatus": {  };
  "hostedHistory.resolvedStatus": {  };
  "hostedHistory.cancelledStatus": {  };
  "hostedHistory.title": {  };
  "hostedHistory.readPermissionRequired": {  };
  "hostedHistory.identityUnavailable": {  };
  "hostedHistory.localIdAllocationRefused": {  };
  "hostedHistory.localRestoreRefused": {  };
  "hostedHistory.localStatusRefused": {  };
  "hostedHistory.localSettleRefused": {  };
  "hostedHistory.readOnlyScopeHelp": {  };
  "hostedHistory.cacheUnavailable": {  };
  "hostedHistory.persistBeforeSendFailed": {  };
  "hostedHistory.persistenceUnknown": {  };
  "hostedHistory.unreadableCache": {  };
  "hostedHistory.originalCacheHeading": {  };
  "hostedHistory.commitSequenceSuffix": { p0: number };
  "hostedHistory.comparisonLabel": {  };
  "hostedHistory.compareSelected": {  };
  "hostedHistory.restoreSelected": {  };
  "hostedHistory.protectedDraftSummary": { p0: number; p1: string };
  "hostedHistory.protectedDraftHeading": {  };
  "hostedHistory.originalDraftBaseHeading": {  };
  "hostedHistory.selectedSourceHeading": {  };
  "hostedHistory.selectedHistoryHeading": {  };
  "hostedHistory.fixedDraftHeading": { p0: number };
  "hostedHistory.fixedSavedHeading": {  };
  "hostedHistory.comparisonMetadata": { p0: string; p1: string };
  "hostedHistory.comparisonMismatch": {  };
  "hostedHistory.originalPending": {  };
  "hostedHistory.restoreDialogLabel": {  };
  "hostedHistory.protectDraftLabel": {  };
  "hostedHistory.protectDraftChoice": {  };
  "hostedHistory.confirmRestore": {  };
  "hostedHistory.restoreBasisChanged": {  };
  "hostedHistory.cancelRestoreDialog": {  };
  "hostedHistory.restoreScopeHelp": {  };
  "hostedHistory.currentSavedBaseHeading": {  };
  "hostedHistory.originalOperationHeading": {  };
  "hostedHistory.clearCheckedRecords": {  };
  "hostedHistory.terminalCacheCleared": {  };
  "hostedHistory.supersededSaveSuffix": {  };
  "hostedHistory.resultUnchecked": {  };
  "hostedHistory.inspectOriginal": {  };
  "hostedHistory.retryOriginal": {  };
  "hostedHistory.settleOriginal": {  };
  "hostedHistory.applyOriginalReceipt": {  };
  "hostedHistory.finishUnavailableDelivery": {  };
  "hostedHistory.finishDeliveryUnavailable": {  };
  "hostedHistory.unavailableDeliveryFinished": {  };
  "hostedHistory.currentConfigurationSourceHeading": {  };
  "hostedHistory.committedResultUnavailable": {  };
  "hostedHistory.originalResultDisclosure": {  };
  "hostedHistory.originalSavedSourceHeading": {  };
  "hostedHistory.originalProtectedDraftHeading": {  };
  "hostedHistory.protectedDraftBaseHeading": {  };
  "hostedHistory.restoredApplied": {  };
  "hostedHistory.restoredSuperseded": {  };
  "hostedReview.mediaReadUnauthorized": {  };
  "hostedReview.pickerLabel": {  };
  "hostedReview.title": {  };
  "hostedReview.saveScopeHelp": {  };
  "hostedReview.readAnnotations": {  };
  "hostedReview.operationIncomplete": {  };
  "hostedReview.unreadableRecovery": {  };
  "hostedReview.originalPending": {  };
  "hostedReview.annotationsRead": {  };
  "hostedReview.savedBodyRequired": {  };
  "hostedReview.sourceBasisMismatch": {  };
  "hostedReview.exactMediaRequired": {  };
  "hostedReview.mediaBasisChanged": {  };
  "hostedReview.sameBodyRequired": {  };
  "hostedReview.selectionRequired": {  };
  "hostedReview.mediaSuggestionUnsupported": {  };
  "hostedReview.originalCommitted": {  };
  "hostedReview.originalEndedWithoutSave": {  };
  "hostedReview.prepared": {  };
  "hostedReview.originalUnknown": {  };
  "hostedReview.rereadRequired": {  };
  "hostedReview.proofreadingTitle": {  };
  "hostedReview.discardDamagedRecovery": {  };
  "hostedReview.bodyLabel": {  };
  "hostedReview.purposeLabel": {  };
  "hostedReview.commentPurpose": {  };
  "hostedReview.markPurpose": {  };
  "hostedReview.suggestionPurpose": {  };
  "hostedReview.targetLabel": {  };
  "hostedReview.selectionTarget": {  };
  "hostedReview.wholeNoteTarget": {  };
  "hostedReview.mediaRegionTarget": {  };
  "hostedReview.wholeMediaTarget": {  };
  "hostedReview.replacementLabel": {  };
  "hostedReview.prepareAnnotation": {  };
  "hostedReview.createAnnotationOperation": {  };
  "hostedReview.emptyReplacementHelp": {  };
  "hostedReview.originalMediaSummary": { p0: string; p1: string };
  "hostedReview.viewOriginalMedia": {  };
  "hostedReview.rereadAnnotations": {  };
  "hostedReview.inspectOriginalHeading": {  };
  "hostedReview.previewChangeCount": { p0: number };
  "hostedReview.annotationHeading": {  };
  "hostedReview.suggestionHeading": {  };
  "hostedReview.beforeSourceHeading": {  };
  "hostedReview.afterSourceHeading": {  };
  "hostedReview.frozenMediaHelp": {  };
  "hostedReview.commitOriginal": {  };
  "hostedReview.inspectOriginal": {  };
  "hostedReview.settleOriginal": {  };
  "hostedReview.suggestionPending": {  };
  "hostedReview.suggestionAccepted": {  };
  "hostedReview.suggestionRejected": {  };
  "hostedReview.discussionResolved": {  };
  "hostedReview.discussionUnresolved": {  };
  "hostedReview.suggestionSummary": { p0: string };
  "hostedReview.targetSummary": { p0: string };
  "hostedReview.exactTarget": {  };
  "hostedReview.mappedTarget": {  };
  "hostedReview.changedTarget": {  };
  "hostedReview.ambiguousTarget": {  };
  "hostedReview.orphanedTarget": {  };
  "hostedReview.unavailableTarget": {  };
  "hostedReview.locateTarget": {  };
  "hostedReview.mediaTargetSummary": { p0: string; p1: string };
  "hostedReview.viewMediaTarget": {  };
  "hostedReview.replyLabel": { p0: string };
  "hostedReview.prepareReply": {  };
  "hostedReview.replyOperation": {  };
  "hostedReview.prepareReopen": {  };
  "hostedReview.prepareResolve": {  };
  "hostedReview.resolveOperation": {  };
  "hostedReview.prepareReject": {  };
  "hostedReview.rejectOperation": {  };
  "hostedReview.prepareAccept": {  };
  "hostedReview.acceptOperation": {  };
  "hostedReview.prepareReconfirm": {  };
  "hostedReview.reconfirmOperation": {  };
  "hostedReview.prepareReattach": {  };
  "hostedReview.reattachOperation": {  };
  "hostedReview.inputRetained": {  };
  "hostedReview.recoveryPersistenceFailed": {  };
  "shell.fileStatusPlain": {  };
  "shell.fileStatusUnmanaged": {  };
  "shell.fileStatusRegistrationPending": {  };
  "shell.fileStatusDuplicateIdentity": {  };
  "shell.fileStatusInvalidIdentity": {  };
  "shell.fileStatusUnsupported": {  };
  "shell.fileStatusMainMissing": {  };
  "shell.viewSource": {  };
  "shell.viewSourceDescription": {  };
  "shell.viewStyledSource": {  };
  "shell.viewStyledSourceDescription": {  };
  "shell.viewSyntaxOnDemand": {  };
  "shell.viewSyntaxOnDemandDescription": {  };
  "shell.viewVisualEditing": {  };
  "shell.viewVisualEditingDescription": {  };
  "shell.viewReading": {  };
  "shell.viewReadingDescription": {  };
  "shell.libraryNavigation": {  };
  "shell.openDocuments": {  };
  "shell.everydayNavigation": {  };
  "shell.identityCannotOpenExactly": {  };
  "shell.returnTargetMismatch": {  };
  "shell.quickOpen": {  };
  "shell.quickOpenShortcut": {  };
  "shell.recentVisits": {  };
  "shell.newNote": {  };
  "shell.openLibraryFirst": {  };
  "shell.openOutsideTypst": {  };
  "shell.saveCurrentNote": {  };
  "shell.openNoteFirst": {  };
  "shell.browseImportResources": {  };
  "shell.openRelationshipGraph": {  };
  "shell.openHeadingStructure": {  };
  "shell.back": {  };
  "shell.forward": {  };
  "shell.insertBlockActions": {  };
  "shell.embeddedQueryRequirements": {  };
  "shell.insertEmbeddedQuery": {  };
  "shell.embeddedQueryDescription": {  };
  "shell.queryEmptyScopePlaceholder": {  };
  "shell.queryName": {  };
  "shell.queryFilter": {  };
  "shell.querySource": {  };
  "shell.queryNewDefinition": {  };
  "shell.queryReuseSavedDefinition": {  };
  "shell.querySelectDefinitionOwner": {  };
  "shell.queryDefinitionOwnerNote": {  };
  "shell.queryReusedDefinition": {  };
  "shell.queryReuseVersionMode": {  };
  "shell.queryPinExactVersion": {  };
  "shell.queryReusedExactVersion": {  };
  "shell.queryLoadOwnerDefinitions": {  };
  "shell.querySelectActualOwnerFirst": {  };
  "shell.queryOwnerHasNoDefinition": {  };
  "shell.queryReuseDescription": {  };
  "shell.insertQuery": {  };
  "shell.querySourceChangedDuringConfirmation": {  };
  "shell.queryNameCharacters": {  };
  "shell.querySelectExactDefinitionVersion": {  };
  "shell.queryProposalOrInputChanged": {  };
  "shell.queryPatchMismatch": {  };
  "shell.queryInstallFieldsFirst": {  };
  "shell.contentImport": {  };
  "shell.importCreatedNoteUnavailable": {  };
  "shell.syncCheckingDraftRetained": {  };
  "shell.syncDiskChanged": {  };
  "shell.syncNoteUnreadable": {  };
  "shell.querySaveFileReceiptMissing": {  };
  "shell.querySavedReopen": {  };
  "shell.queryCommittedDiskChanged": {  };
  "shell.querySavedNewInputRetained": {  };
  "shell.oldEditCannotApply": {  };
  "shell.inputEnteredDraft": {  };
  "shell.targetOutsideCurrentLibrary": {  };
  "shell.committedContentReceiptMismatch": {  };
  "shell.noteRecycledDraftRetained": {  };
  "shell.createdFileOpenFromList": { p0: string };
  "shell.fileOperationCompletedNewInputRetained": {  };
  "shell.parentFolderRecycled": {  };
  "shell.folderOperationCompleted": { p0: string };
  "shell.childNoteChanged": {  };
  "shell.libraryStyleRecompiling": {  };
  "shell.olderVersionSavedReopen": {  };
  "shell.restoreReceiptNoteMismatch": {  };
  "shell.openedTargetDiskChanged": {  };
  "shell.closeDocument": { p0: string };
  "shell.openLibrary": {  };
  "shell.openLibraryDescription": {  };
  "shell.folderPath": {  };
  "shell.createLibrary": {  };
  "shell.createLibraryDescription": {  };
  "shell.newFolderPath": {  };
  "shell.openTypstFile": {  };
  "shell.openTypstFileDescription": {  };
  "shell.filePath": {  };
  "shell.openFile": {  };
  "shell.saveAs": {  };
  "shell.saveAsDescription": {  };
  "shell.libraryPathPlaceholder": {  };
  "shell.filePathPlaceholder": {  };
  "shell.currentPath": { p0: string };
  "shell.localDevice": {  };
  "shell.ordinaryFolderEditable": {  };
  "shell.ordinaryFolderCreateLibraryHint": {  };
  "shell.searchFilesPlaceholder": {  };
  "shell.searchFiles": {  };
  "shell.bodyPropertyQuery": {  };
  "shell.returnEntireLibrary": {  };
  "shell.emptyLibraryTitle": {  };
  "shell.emptyLibraryDescription": {  };
  "shell.searchResults": {  };
  "shell.filesAndNotes": {  };
  "shell.scanIncomplete": {  };
  "shell.toggleChildFiles": {  };
  "shell.browseFolderOnly": { p0: string };
  "shell.setFolderBrowseScope": { p0: string };
  "shell.toggleFolder": { p0: string };
  "shell.moreActionsForEntry": { p0: string };
  "shell.searchNoMatch": { p0: string };
  "shell.folderHasNoNotes": {  };
  "shell.libraryNoticeCount": { p0: number };
  "shell.recoveryRecords": {  };
  "shell.openSelectedNote": {  };
  "shell.selectedItemMainFileUnavailable": {  };
  "shell.previewSelectedItem": {  };
  "shell.copySelectedFullPath": {  };
  "shell.wholeNodeFileActions": {  };
  "shell.openExactNoteBeforeFileImpact": {  };
  "shell.oneExactNodePerOperation": {  };
  "shell.browseNodeContents": {  };
  "shell.entryActions": { p0: string };
  "shell.selectedItemActions": { p0: number };
  "shell.itemPreview": {  };
  "shell.itemPreviewDescription": {  };
  "shell.itemSummaryUnavailable": {  };
  "shell.nodeContents": {  };
  "shell.savingEllipsis": {  };
  "shell.showLibraryNavigation": {  };
  "shell.writingAndKnowledge": {  };
  "shell.importRecognition": {  };
  "shell.timeline": {  };
  "shell.localNativeTypst": {  };
  "shell.textAwaitingConfirmation": {  };
  "shell.recoveredDraftDiskConflict": {  };
  "shell.saving": {  };
  "shell.saveResultAwaitingConfirmation": {  };
  "shell.draftRecoveryWriteFailed": {  };
  "shell.draftRecovered": {  };
  "shell.unsaved": {  };
  "shell.saved": {  };
  "shell.openAnotherFile": {  };
  "shell.filesOnYourDevice": {  };
  "shell.localPreviewEdition": {  };
  "shell.characterCount": { p0: string };
  "shell.libraryNote": {  };
  "shell.ordinaryTypstFile": {  };
  "shell.textUpdating": {  };
  "shell.textSyncingToDraft": {  };
  "shell.checkingSyncResult": {  };
  "shell.previewAnnotationsAwaitComparison": {  };
  "shell.previewUpdating": {  };
  "shell.draftPreviewUpdated": {  };
  "shell.previewErrorSourceRetained": {  };
  "shell.recoveryDraftNotWritten": { p0: string };
  "shell.recoveryDraftRetained": {  };
  "shell.yourWritingSpaceEyebrow": {  };
  "shell.welcomeHeadline": {  };
  "shell.welcomeDescription": {  };
  "shell.openLibraryWelcomeHint": {  };
  "shell.createLibraryWelcomeHint": {  };
  "shell.openDotTypFile": {  };
  "shell.openDotTypFileWelcomeHint": {  };
  "shell.retryConnection": {  };
  "shell.ordinaryFolderOpened": {  };
  "shell.libraryOpened": {  };
  "shell.libraryPartialScan": {  };
  "shell.createNewLibrary": {  };
  "shell.localCapabilities": {  };
  "shell.diskChangedCompareBeforeSaving": {  };
  "shell.endnoteResourcesVerified": {  };
  "shell.originalEndnoteModuleStatus": { p0: string };
  "shell.noPendingEndnoteModule": {  };
  "shell.endnoteModuleConfirmedBodyUnsaved": {  };
  "shell.cancelledModuleReprepared": {  };
  "shell.originalModuleStatus": { p0: string };
  "shell.unappliedNoteInputRetained": {  };
  "shell.noteSwitchedNumberingNotOpened": {  };
  "shell.documentView": {  };
  "shell.documentLayout": {  };
  "shell.continuousLayout": {  };
  "shell.pagedPreview": {  };
  "shell.collapsePreview": {  };
  "shell.showPreview": {  };
  "shell.recycledReadOnly": {  };
  "shell.readOnlyCurrentDraft": {  };
  "shell.recoveredPreviousDraftView": {  };
  "shell.retrieveUnappliedNoteInput": {  };
  "shell.numberingControls": {  };
  "shell.outlineHeadingStructure": {  };
  "shell.recoveredDraftDiskDiffers": {  };
  "shell.compareAndMerge": {  };
  "shell.openSaveAsTarget": {  };
  "shell.compareDiskContent": {  };
  "shell.pagedPreviewQueryHint": {  };
  "shell.continuousDraftWithQueries": {  };
  "shell.sourceEditingArea": {  };
  "shell.draftPreview": {  };
  "shell.continuousReading": {  };
  "shell.streamingDraftPreview": {  };
  "shell.readOnlyDraft": {  };
  "shell.visualDraft": {  };
  "shell.currentConstructSyntax": {  };
  "shell.collapseSyntax": {  };
  "shell.sourceFormattingTools": {  };
  "shell.formatBold": {  };
  "shell.formatItalic": {  };
  "shell.formatStrike": {  };
  "shell.formatHeading": {  };
  "shell.formatEquation": {  };
  "shell.formatLink": {  };
  "shell.sourceKeyboardHint": {  };
  "shell.lastSuccessfulPreviewError": { p0: string };
  "shell.lastPreviewUpdating": {  };
  "shell.draftPreviewUnavailable": {  };
  "shell.viewSourceAction": {  };
  "shell.compilingDraft": {  };
  "shell.syncCheckingCurrentDraftRetained": {  };
  "shell.noteMovedCompareDisk": {  };
  "shell.previewUnavailableInputRetained": {  };
  "shell.editParagraphText": {  };
  "shell.expandSourceExcerpt": { p0: string };
  "shell.expandSourceHint": {  };
  "shell.layoutNeedsPagination": {  };
  "shell.viewNoteBodyMarkers": { p0: string };
  "shell.endnote": {  };
  "shell.footnote": {  };
  "shell.equationNumberCaption": {  };
  "shell.objectCaptionNumbering": {  };
  "shell.viewBodyMarkersNotes": {  };
  "shell.editEmptyContent": {  };
  "shell.readOnlyPartViewSource": {  };
  "shell.exactEquationSelected": {  };
  "shell.continueWritingPlaceholder": {  };
  "shell.startWritingPlaceholder": {  };
  "shell.newParagraphInput": {  };
  "shell.noSafeEditableRegion": {  };
  "shell.visualEditingBoundaryHint": {  };
  "shell.diagnosticSummary": { p0: string; p1: string };
  "shell.errorCount": { p0: number };
  "shell.noticeCount": { p0: number };
  "shell.sourceSizeLimitExceeded": {  };
  "shell.previewFailed": { p0: string };
  "shell.previousCreationUnconfirmedRetry": {  };
  "shell.creationUnconfirmedRetrySameOperation": {  };
  "shell.previousCreationUnconfirmedRetryOriginal": {  };
  "shell.libraryCreated": {  };
  "shell.ordinaryFolderCannotCreateNote": {  };
  "shell.saveToFolder": { p0: string };
  "shell.noteName": {  };
  "shell.untitledNotePlaceholder": {  };
  "shell.noteNameDescription": {  };
  "shell.createAndOpen": {  };
  "shell.noteCreatedOpenIncomplete": { p0: string };
  "shell.openOriginalNoteFromList": {  };
  "shell.queryNoteLocationNeedsComparison": {  };
  "shell.queryProposalBasisChanged": {  };
  "shell.queryRowExactNavigationMissing": {  };
  "shell.recycleResultIdentityMissing": {  };
  "shell.lastUnsavedDraftRecovered": {  };
  "shell.oldDirectoryScopeUnavailable": {  };
  "shell.returnTargetDiskChanged": {  };
  "shell.noteRecycledRestoreOrSaveAs": {  };
  "shell.creationTargetChanged": {  };
  "shell.saveQueryReservationInputChanged": {  };
  "shell.saveUnconfirmedDraftRetained": {  };
  "shell.commitSessionChangedAwaitOriginalResult": {  };
  "shell.savedRecoveryUpdateUnavailable": {  };
  "shell.saveAsCreatedTargetChanged": {  };
  "shell.savedBasisChangedCheckDisk": {  };
  "shell.savedLaterInputInDraft": {  };
  "shell.savedSentence": {  };
  "shell.savedQueriesNotRunnable": {  };
  "shell.committedDeliveryIncomplete": {  };
  "shell.savedRecoveryInformationFailed": { p0: string };
  "shell.saveUnknownConfirmSameOperation": {  };
  "shell.compareDraftAndDisk": {  };
  "shell.compareDraftAndDiskDescription": {  };
  "shell.draftOriginalVersion": {  };
  "shell.currentDiskContent": {  };
  "shell.anotherRetainedDraft": { p0: string };
  "shell.retainedDraft": { p0: string };
  "shell.draftOriginalVersionPath": { p0: string };
  "shell.thisDraftOriginalVersion": {  };
  "shell.draftOriginalVersionUnconfirmed": {  };
  "shell.mergedDraftEditable": {  };
  "shell.closeKeepDraft": {  };
  "shell.useDiskVersion": {  };
  "shell.applyMergedDraft": {  };
  "shell.mergeConfirmationNewInput": {  };
  "shell.diskVersionAppliedRecoveryKept": {  };
  "shell.explicitMergeApplied": {  };
  "shell.recoveryRecordsDescription": {  };
  "shell.noPendingFileOperations": {  };
  "shell.operationStatus": { p0: string };
  "shell.compareAndResolve": {  };
  "shell.viewAgain": {  };
  "shell.inspectFileRecovery": {  };
  "shell.inspectFileRecoveryDescription": {  };
  "shell.recoveryCompleteBefore": {  };
  "shell.recoveryCompletePlanned": {  };
  "shell.recoveryConfirmedIntermediate": {  };
  "shell.recoveryPartialAllFilesConfirmed": {  };
  "shell.recoveryOtherChanges": {  };
  "shell.recoveryUnreadable": {  };
  "shell.preOperationContent": {  };
  "shell.plannedContent": {  };
  "shell.currentContent": {  };
  "shell.fileMissingOrUnreadable": {  };
  "shell.binaryFileSize": { p0: string };
  "shell.downloadVersionToCompare": {  };
  "shell.proposedContent": {  };
  "shell.noReadableFileContent": {  };
  "shell.keepOriginalStateUnblock": {  };
  "shell.acceptAllPlannedContent": {  };
  "shell.continueRemainingOriginalFiles": {  };
  "shell.recoveryResolutionConfirmed": {  };
  "shell.insertLink": {  };
  "shell.insertLinkDescription": {  };
  "shell.linkTargetAddress": {  };
  "shell.linkTargetPlaceholder": {  };
  "shell.chooseFromLibrary": {  };
  "shell.linkDisplayText": {  };
  "shell.linkTextPlaceholder": {  };
  "shell.insert": {  };
  "shell.previewAnchorMissing": {  };
  "shell.openExternalLink": {  };
  "shell.openInBrowser": {  };
  "shell.resourceLinkExactIdentityMissing": {  };
  "shell.resourceOpenedPositionUnconfirmed": {  };
  "shell.localServiceUnavailable": {  };
  "shell.offlineFontsIncomplete": { p0: string };
  "shell.currentBodyActions": {  };
  "hostedShell.bodyCannotSave": {  };
  "hostedShell.queryPromotePlanHint": {  };
  "hostedShell.personalFormInputMemoryOnly": {  };
  "hostedShell.fieldsChangedQueryMustRerun": {  };
  "hostedShell.queryRowNoBodyReadRight": {  };
  "hostedShell.querySourceNoAuthorizedNavigation": {  };
  "hostedShell.personalInputNotDurable": {  };
  "hostedShell.suggestionCommittedReopenBody": {  };
  "hostedShell.writingControlReadEndpointUnavailable": {  };
  "hostedShell.hostedProposalBasisChanged": {  };
  "hostedShell.cannotOpenHostPath": {  };
  "hostedShell.checkDraftSaveBeforeEditing": {  };
  "hostedShell.sessionExpiredDraftUndoRetained": {  };
  "hostedShell.sessionExpiredRecoveryUnavailable": {  };
  "hostedShell.refreshDocumentListFailed": {  };
  "hostedShell.sharedSettingsReadPermissionChanged": {  };
  "hostedShell.sharedSettingsVersionUnknown": {  };
  "hostedShell.sharedProcessingDefaults": {  };
  "hostedShell.tagStructureChangedQueryMustRerun": {  };
  "hostedShell.newNoteNoIndependentRead": {  };
  "hostedShell.recognitionUnavailable": {  };
  "hostedShell.libraryConfigurationCommitted": {  };
  "hostedShell.structureProtectionBodyOrUserChanged": {  };
  "hostedShell.originalSaveRestoreUnverified": {  };
  "hostedShell.structureSessionPaused": {  };
  "hostedShell.bodySessionChangedDuringCheck": {  };
  "hostedShell.draftProtectionUserOrObjectChanged": {  };
  "hostedShell.structureCommittedDraftRetained": {  };
  "hostedShell.structureResultNoBodyRead": {  };
  "hostedShell.structureNewLocationEligibilityChanged": {  };
  "hostedShell.originalStableFragmentLink": {  };
  "hostedShell.stableFragmentLocationResult": {  };
  "hostedShell.openNoteWithoutFragment": {  };
  "hostedShell.targetUnavailable": {  };
  "hostedShell.operationCheckingKeepLinkDraft": {  };
  "hostedShell.resolvingAuthorizedLink": {  };
  "hostedShell.stableLinkReceiptMismatch": {  };
  "hostedShell.stableLinkTargetUnavailable": {  };
  "hostedShell.targetSaveUnverified": {  };
  "hostedShell.stagedTargetAuthorizedMismatch": {  };
  "hostedShell.targetRecoveryUnparseable": {  };
  "hostedShell.fragmentLabelMissingInDraft": {  };
  "hostedShell.fragmentLabelAmbiguousInDraft": {  };
  "hostedShell.fragmentLabelNotExactlyLocatable": {  };
  "hostedShell.fragmentLabelExactRangeMissing": {  };
  "hostedShell.fragmentFailureBodyUndoRetained": { p0: string };
  "hostedShell.fragmentLateRangeNotAdopted": {  };
  "hostedShell.fragmentExactlyLocatedInDraft": { p0: string };
  "hostedShell.fragmentLocatedBodyUnsaved": {  };
  "hostedShell.fragmentFailureCurrentBodyRetained": { p0: string };
  "hostedShell.fragmentLocationIncomplete": {  };
  "hostedShell.noteAuthorizedStableIdentityMissing": {  };
  "hostedShell.stableIdentityUnavailable": {  };
  "hostedShell.openOriginalForRestoreReceipt": {  };
  "hostedShell.objectChangedRestoreReceiptRetained": {  };
  "hostedShell.restoreObjectOrUserChanged": {  };
  "hostedShell.restoreResultNoCurrentDeliveryRight": {  };
  "hostedShell.rereadObjectOrUserChanged": {  };
  "hostedShell.originalDeliveryStatusChanged": {  };
  "hostedShell.selectDocument": {  };
  "hostedShell.protectedDisplayClearStorageFailure": { p0: string };
  "hostedShell.personalInputMemoryAfterClearSuffix": {  };
  "hostedShell.credentialsInvalidCacheCleared": {  };
  "hostedShell.authorizationChangedViewsCacheCleared": {  };
  "hostedShell.authorizationChangedRefreshDocuments": {  };
  "hostedShell.queryObjectOrScopeUnavailable": {  };
  "hostedShell.queryEligibilityUnverified": {  };
  "hostedShell.authorizationChangedRefreshMedia": {  };
  "hostedShell.authorizationChangedRefreshLinks": {  };
  "hostedShell.objectAuthorizationChangedRefreshDocuments": {  };
  "hostedShell.scopedDefinitionRulesRequired": {  };
  "hostedShell.requestFailed": {  };
  "hostedShell.reauthenticateOriginalAccount": {  };
  "hostedShell.recoveryAccountOrAuthorizationChanged": {  };
  "hostedShell.authorizationChangedNewInputRetained": {  };
  "hostedShell.reopenOriginalUnderNewAuthorization": {  };
  "hostedShell.originalSaveUnknownIdRetained": {  };
  "hostedShell.openOriginalCheckDraftAndOperation": {  };
  "hostedShell.existingDraftInputNotOverwritten": {  };
  "hostedShell.originalSaveCheckSameId": {  };
  "hostedShell.recoveryCheckNewInputOrObjectChanged": {  };
  "hostedShell.recoveryTargetOrBaselineMismatch": {  };
  "hostedShell.personalInputRestoredAsUnsavedDraft": {  };
  "hostedShell.authorizationUpdatedReopen": {  };
  "hostedShell.connectedIdentity": { p0: string; p1: string };
  "hostedShell.panelDocumentDirectory": {  };
  "hostedShell.panelProperties": {  };
  "hostedShell.panelAnnotations": {  };
  "hostedShell.panelQueries": {  };
  "hostedShell.panelOfficeImportOutput": {  };
  "hostedShell.panelLibraryConfiguration": {  };
  "hostedShell.panelMedia": {  };
  "hostedShell.panelStructure": {  };
  "hostedShell.panelKnowledgeLinks": {  };
  "hostedShell.panelCitations": {  };
  "hostedShell.panelTags": {  };
  "hostedShell.panelRecoveryMaterials": {  };
  "hostedShell.panelsNotReadyRetry": { p0: string };
  "hostedShell.panelNotReady": { p0: string; p1: string };
  "hostedShell.accessibleSearchCount": { p0: number };
  "hostedShell.searchIncompleteCount": { p0: number };
  "hostedShell.authorizationUpdatedReselectDocument": {  };
  "hostedShell.verifyingTargetKeepDraftUndo": {  };
  "hostedShell.openReceiptTargetMismatch": {  };
  "hostedShell.targetRecoveryNotDurableNoSwitch": {  };
  "hostedShell.originalSaveUnknownCannotSaveAgain": {  };
  "hostedShell.bothDraftsRetainedCompareMerge": {  };
  "hostedShell.personalDraftRecoveredBodyUnsaved": {  };
  "hostedShell.currentDraftRead": {  };
  "hostedShell.saveUnconfirmedCheckOriginal": {  };
  "hostedShell.newInputStillInDraft": {  };
  "hostedShell.requestIncompleteDraftRetained": {  };
  "hostedShell.personalDraftBodyUnsaved": {  };
  "hostedShell.connectionLostDraftRetained": {  };
  "hostedShell.browserRecoveryUnavailableCopyInput": {  };
  "hostedShell.signedOut": {  };
  "hostedShell.authorizationUpdatedViewsCacheCleared": {  };
  "hostedShell.mergeBasisConfirmedSaveToCommit": {  };
  "hostedShell.draftChangedRegeneratePreview": {  };
  "hostedShell.authorizedContentPreview": {  };
  "hostedShell.previewAuthorizedDependenciesOnly": {  };
  "hostedShell.downloadIncompleteNoDelivery": {  };
  "hostedShell.savedSourceDownloaded": {  };
  "hostedShell.authorizedStableNoteLinkCopied": {  };
  "hostedShell.connectionLostNoAutomaticCommit": {  };
  "editor.nativeRangeChanged": {  };
  "editor.nativeRangesOverlap": {  };
  "editor.rangeSplitsCharacterOrLineBreak": {  };
  "editor.sourceEditorRangeRetiredLabel": {  };
  "editor.styleUpdatePending": {  };
  "editor.personalRecoveryBaselineMismatch": {  };
  "editor.draftChangedOldProposal": {  };
  "editor.nativeSelectionInvalid": {  };
  "editor.currentConstructSourceLabel": {  };
  "hostedEditor.modeSource": {  };
  "hostedEditor.modeStyledSource": {  };
  "hostedEditor.modeSyntaxOnDemand": {  };
  "hostedEditor.modeVisualWriting": {  };
  "hostedEditor.modeReading": {  };
  "hostedEditor.draftOrSessionChanged": {  };
  "hostedEditor.retainedSessionLimit": {  };
  "hostedEditor.structureSessionPaused": {  };
  "hostedEditor.aliasRebindRequiresPausedEditor": {  };
  "hostedEditor.sourceOccurrenceExactRangeMissing": {  };
  "hostedEditor.targetDraftChangedDuringLocation": {  };
  "hostedEditor.bodySessionChangedNoRegistration": {  };
  "hostedEditor.draftChangedDuringRead": {  };
  "hostedEditor.recoveryNewInputRetained": {  };
  "hostedEditor.libraryBasisChangedRecompile": {  };
  "hostedEditor.savedDefinitionRequiresWritableBody": {  };
  "hostedEditor.registrationBasisChangedCheckPlan": {  };
  "hostedEditor.queryReadEndpointUnavailable": {  };
  "hostedEditor.stableSessionMissingPersonalNumbering": {  };
  "hostedEditor.personalNumberingReadContextChanged": {  };
  "hostedEditor.bodyNotOpen": {  };
  "hostedEditor.noPendingModuleInstallation": {  };
  "hostedEditor.cancelledModuleReprepared": {  };
  "hostedEditor.sessionChangedNumberingNotOpened": {  };
  "hostedEditor.editingBasisChangedNoRegistration": {  };
  "hostedEditor.registrationBasisChangedNoSend": {  };
  "hostedEditor.queryProposalBasisChanged": {  };
  "hostedEditor.updatingDraftPreview": {  };
  "hostedEditor.previewSourceGenerationMismatch": {  };
  "hostedEditor.previewCurrentSaveExplicitly": {  };
  "hostedEditor.collapseBodyQueryPreview": {  };
  "hostedEditor.showBodyQueryPreview": {  };
  "hostedEditor.updateWritingPreview": {  };
  "hostedEditor.undo": {  };
  "hostedEditor.redo": {  };
  "hostedEditor.draftPreviewNotReady": {  };
  "hostedEditor.sourceQueryPreviewHint": {  };
  "hostedEditor.previousPreviewRangeReadOnly": {  };
  "hostedEditor.layoutNeedsPaginationHint": {  };
  "hostedEditor.openStableLink": {  };
  "hostedEditor.viewStableResourceLink": {  };
  "hostedEditor.generatedAndDependencyReadOnly": {  };
  "documentNotes.waitingProjection": {  };
  "documentNotes.sourceRangeMismatch": {  };
  "documentNotes.bodyMissingOrDuplicate": {  };
  "documentNotes.uniqueMainSourceRequired": {  };
  "documentNotes.captionSourceAmbiguous": {  };
  "documentNotes.objectSourceRange": { p0: string; p1: number; p2: number };
  "documentNotes.table": {  };
  "documentNotes.equation": {  };
  "documentNotes.image": {  };
  "documentNotes.proposalSourceChanged": {  };
  "documentNotes.writePermissionRequired": {  };
  "documentNotes.finishComposition": {  };
  "documentNotes.clipboardWriteUnavailable": {  };
  "documentNotes.tableCategory": {  };
  "documentNotes.figureCategory": {  };
  "documentNotes.insertionLocationRequired": {  };
  "documentNotes.title": {  };
  "documentNotes.footnote": {  };
  "documentNotes.endnote": {  };
  "documentNotes.captionsAndNumbering": {  };
  "documentNotes.summary": { p0: number; p1: number; p2: number };
  "documentNotes.waitingAuthorizedProjection": {  };
  "documentNotes.projectionUnavailable": {  };
  "documentNotes.finishInputOrWait": {  };
  "documentNotes.applyContentBeforeMarkers": {  };
  "documentNotes.applyBeforeSwitch": {  };
  "documentNotes.applyBeforeNavigate": {  };
  "documentNotes.sourceUnlocatable": {  };
  "documentNotes.bodyLabel": {  };
  "documentNotes.literalMode": {  };
  "documentNotes.nativeMode": {  };
  "documentNotes.noteContentMode": {  };
  "documentNotes.contentMode": {  };
  "documentNotes.content": {  };
  "documentNotes.nativeModeHelp": {  };
  "documentNotes.preserveNumbering": {  };
  "documentNotes.captionWithoutNumber": {  };
  "documentNotes.nativePatternNumbering": {  };
  "documentNotes.captionNumberingMode": {  };
  "documentNotes.nativeNumberingPattern": {  };
  "documentNotes.numbering": {  };
  "documentNotes.nativeNumberingExamples": {  };
  "documentNotes.nativeNumberingPlaceholder": {  };
  "documentNotes.revealMarker": { p0: number };
  "documentNotes.readOnly": {  };
  "documentNotes.applyNoteContent": {  };
  "documentNotes.removeDefinitionMarker": {  };
  "documentNotes.removeMarker": {  };
  "documentNotes.repeatAtOriginalLocation": {  };
  "documentNotes.confirmRemoveAllLabel": {  };
  "documentNotes.confirmRemoveAllHelp": { p0: number };
  "documentNotes.removeNoteAndReferences": {  };
  "documentNotes.confirmRemovalScope": {  };
  "documentNotes.captionHeading": { p0: string; p1: string };
  "documentNotes.unnumbered": {  };
  "documentNotes.captionOwnershipHelp": {  };
  "documentNotes.preserveCaptionPosition": {  };
  "documentNotes.aboveObject": {  };
  "documentNotes.belowObject": {  };
  "documentNotes.captionPosition": {  };
  "documentNotes.position": {  };
  "documentNotes.applyCaptionAndNumbering": {  };
  "documentNotes.revealObjectSource": {  };
  "documentNotes.equationNumbering": {  };
  "documentNotes.equationNumberingHelp": { p0: string };
  "documentNotes.nativeGenerated": {  };
  "documentNotes.unnumberedOrUnverified": {  };
  "documentNotes.applyEquationNumbering": {  };
  "documentNotes.chooseEquationNumbering": {  };
  "documentNotes.revealEquationSource": {  };
  "documentNotes.equationSourceAmbiguous": {  };
  "documentNotes.addCaptionToObject": {  };
  "documentNotes.insertNote": { p0: string };
  "documentNotes.selectNoteHelp": {  };
  "documentNotes.captionObject": {  };
  "documentNotes.owningObject": {  };
  "documentNotes.chooseObjectHelp": {  };
  "documentNotes.addCaptionToSelected": {  };
  "documentNotes.uniqueObjectRequired": {  };
  "documentNotes.caretInsertionHelp": {  };
  "documentNotes.bodyEndInsertionHelp": {  };
  "documentNotes.endnoteModuleHelp": {  };
  "documentNotes.prepareEndnoteModule": {  };
  "documentNotes.applyBeforePrepareModule": {  };
  "documentNotes.inspectOriginalModuleInstall": {  };
  "documentNotes.retryOriginalModuleInstall": {  };
  "documentNotes.applyBeforeRetryModule": {  };
  "documentNotes.restartCancelledModuleInstall": {  };
  "documentNotes.applyBeforeRestartModule": {  };
  "documentNotes.settleUninstalledModule": {  };
  "documentNotes.applyBeforeSettleModule": {  };
  "documentNotes.retainedNewInput": {  };
  "documentNotes.retainedNewInputHelp": {  };
  "documentNotes.sourceUnreadable": {  };
  "documentNotes.proposalReadOnly": {  };
  "documentNotes.applying": {  };
  "documentNotes.undoAfterApplyHelp": { p0: string };
  "documentNotes.captionScope": {  };
  "documentNotes.noteScope": {  };
  "documentNotes.addCaption": {  };
  "documentNotes.newNote": { p0: string };
  "documentNotes.applyBeforeNewProposal": {  };
  "documentNotes.noCaption": {  };
  "documentNotes.equationNumberingSummary": { p0: string };
  "documentNotes.nativeNumbering": {  };
  "documentNotes.noteCardSummary": { p0: string; p1: string; p2: number };
  "documentNotes.emptyNote": {  };
  "documentNotes.copyNoteText": {  };
  "documentNotes.unlocatedNativeSource": { p0: string };
  "documentNotes.noWritableProjection": {  };
  "documentNotes.revealNativeSource": {  };
  "documentNotes.cancelProposal": {  };
  "writing.integerRequired": {  };
  "writing.basisChanged": {  };
  "writing.apply": {  };
  "writing.waitEditingMap": {  };
  "writing.roleNotLossless": { p0: string; p1: string };
  "writing.title": {  };
  "writing.subtitle": {  };
  "writing.uniqueTitleRequired": {  };
  "writing.documentTitle": {  };
  "writing.documentSubtitle": {  };
  "writing.titleHelp": {  };
  "writing.subtitleHelp": {  };
  "writing.titleText": {  };
  "writing.subtitleText": {  };
  "writing.addContent": {  };
  "writing.insertHelp": {  };
  "writing.paragraph": {  };
  "writing.heading": {  };
  "writing.bulletList": {  };
  "writing.numberedList": {  };
  "writing.termList": {  };
  "writing.image": {  };
  "writing.equation": {  };
  "writing.plainTable": {  };
  "writing.codeBlock": {  };
  "writing.newContent": {  };
  "writing.headingLevelHelp": {  };
  "writing.displayEquation": {  };
  "writing.codeLanguagePlaceholder": {  };
  "writing.codeLanguage": {  };
  "writing.imagePathHelp": {  };
  "writing.tsvInputHelp": {  };
  "writing.termInputHelp": {  };
  "writing.listInputHelp": {  };
  "writing.contentPlaceholder": {  };
  "writing.tableDimensions": { p0: number; p1: number };
  "writing.contentKind": {  };
  "writing.content": {  };
  "writing.add": {  };
  "writing.headingSourceChanged": {  };
  "writing.headingHelp": {  };
  "writing.runInHeading": {  };
  "writing.setHeadingLevel": {  };
  "writing.setRunIn": {  };
  "writing.operation": {  };
  "writing.level": {  };
  "writing.equationSourceChanged": {  };
  "writing.editEquation": {  };
  "writing.equationHelp": {  };
  "writing.nativeMathExpression": {  };
  "writing.mathExpression": {  };
  "writing.codeSourceChanged": {  };
  "writing.codeRangeUnavailable": {  };
  "writing.editCode": {  };
  "writing.codeHelp": {  };
  "writing.standaloneCodeBlock": {  };
  "writing.codeContent": {  };
  "writing.tableSourceChanged": {  };
  "writing.table": {  };
  "writing.tableHelp": {  };
  "writing.finishTableEditing": {  };
  "writing.addLink": {  };
  "writing.linkHelp": {  };
  "writing.linkTarget": {  };
  "writing.linkText": {  };
  "writing.insertClipboardTable": {  };
  "writing.clipboardTableHelp": {  };
  "writing.tsvFormat": {  };
  "writing.csvFormat": {  };
  "writing.htmlTableFormat": {  };
  "writing.acceptTextConversionLoss": {  };
  "writing.pendingTableInput": {  };
  "writing.clipboardTableSummary": { p0: number; p1: number; p2: number; p3: string };
  "writing.readClipboardTable": {  };
  "writing.clipboardTargetChanged": {  };
  "writing.clipboardReadUnavailable": {  };
  "writing.inputFormat": {  };
  "writing.tableInput": {  };
  "writing.insertTable": {  };
  "writing.fixTableInput": {  };
  "writing.acceptFormatLossRequired": {  };
  "writing.toolbar": {  };
  "writing.bold": {  };
  "writing.italic": {  };
  "writing.strikethrough": {  };
  "reading.appearance": {  };
  "reading.fontSize": {  };
  "reading.lineWidth": {  };
  "reading.lineHeight": {  };
  "writing.extractNote": {  };
  "writing.extractHelp": {  };
  "writing.extractionComplete": {  };
  "writing.extractionSourceChanged": {  };
  "writing.editHere": {  };
  "writing.literalSlash": {  };
  "writing.moveSection": {  };
  "writing.moveSectionUp": {  };
  "writing.moveSectionDown": {  };
  "writing.moveSectionHelp": {  };
  "writing.afterMove": {  };
  "writing.section": {  };
  "writing.list": {  };
  "writing.code": {  };
  "writing.link": {  };
  "writing.undo": {  };
  "writing.redo": {  };
  "writing.structureExpired": {  };
  "writing.structureActions": {  };
  "writing.headingSummary": { p0: string; p1: string };
  "writing.runIn": {  };
  "writing.separateParagraph": {  };
  "writing.indent": {  };
  "writing.outdent": {  };
  "writing.editSource": {  };
  "tableGrid.editLabel": {  };
  "tableGrid.toolsLabel": {  };
  "tableGrid.sourceChanged": {  };
  "tableGrid.selectionStatus": { p0: number; p1: number; p2: number; p3: number; p4: number; p5: number; p6: string; p7: string };
  "tableGrid.cellEditingHelp": {  };
  "tableGrid.gridNavigationHelp": {  };
  "tableGrid.appendRowHelp": {  };
  "tableGrid.structureReadOnly": { p0: string };
  "tableGrid.topologyUnverified": {  };
  "tableGrid.compositionPending": {  };
  "tableGrid.mappingUnavailable": {  };
  "tableGrid.proposalExpired": {  };
  "tableGrid.structureChangeUnsafe": {  };
  "tableGrid.changeAwaitingPreview": {  };
  "tableGrid.nativeCellUseSource": {  };
  "tableGrid.wholeCellSelectionNotice": {  };
  "tableGrid.selectionLabel": {  };
  "tableGrid.selectColumn": { p0: number };
  "tableGrid.selectRow": { p0: number };
  "tableGrid.cellTextLabel": { p0: number; p1: number };
  "tableGrid.linkProjectionExpired": {  };
  "tableGrid.nativeReadOnlyContent": {  };
  "tableGrid.cellSourceUnavailable": {  };
  "tableGrid.useExplicitCut": {  };
  "tableGrid.selectionTextExportUnavailable": {  };
  "tableGrid.flattenCopyTitle": {  };
  "tableGrid.flattenCopyHelp": {  };
  "tableGrid.copy": {  };
  "tableGrid.copyConfirmationExpired": {  };
  "tableGrid.htmlClipboardUnavailable": {  };
  "tableGrid.clipboardWriteUnavailable": {  };
  "tableGrid.cutTargetChanged": {  };
  "tableGrid.copyComplete": { p0: string; p1: string; p2: number; p3: number };
  "tableGrid.wholeTableScope": {  };
  "tableGrid.selectedRangeScope": {  };
  "tableGrid.pasteSelectionSizeMismatch": { p0: number; p1: number };
  "tableGrid.pastePreviewDescription": { p0: number; p1: number; p2: number; p3: number; p4: string; p5: string };
  "tableGrid.pasteRequiresExpansion": {  };
  "tableGrid.pasteWithinTable": {  };
  "tableGrid.pasteRange": {  };
  "tableGrid.expandAndPaste": {  };
  "tableGrid.paste": {  };
  "tableGrid.pastePreviewExpired": {  };
  "tableGrid.clipboardReadTargetChanged": {  };
  "tableGrid.clipboardFormatUnsupported": {  };
  "tableGrid.clipboardReadUnavailable": {  };
  "tableGrid.insertRowAbove": {  };
  "tableGrid.insertRowBelow": {  };
  "tableGrid.insertColumnLeft": {  };
  "tableGrid.insertColumnRight": {  };
  "tableGrid.deleteSelectedRow": {  };
  "tableGrid.deleteRequiresOneRow": {  };
  "tableGrid.deleteSelectedColumn": {  };
  "tableGrid.deleteRequiresOneColumn": {  };
  "tableGrid.moveRowUp": {  };
  "tableGrid.moveRowDown": {  };
  "tableGrid.moveColumnLeft": {  };
  "tableGrid.moveColumnRight": {  };
  "tableGrid.moveAtBoundary": {  };
  "tableGrid.mergeSelectedCells": {  };
  "tableGrid.mergeSelectedCellsTitle": {  };
  "tableGrid.mergeHelp": {  };
  "tableGrid.merge": {  };
  "tableGrid.splitCurrentCell": {  };
  "tableGrid.splitCurrentCellTitle": {  };
  "tableGrid.splitHelp": {  };
  "tableGrid.split": {  };
  "tableGrid.firstRowAsHeader": {  };
  "tableGrid.leadingRowsAsHeader": {  };
  "tableGrid.headerMustStartAtFirstRow": {  };
  "tableGrid.removeHeader": {  };
  "tableGrid.transposeWholeTable": {  };
  "tableGrid.transposeRequiresNoHeader": {  };
  "tableGrid.transposeHelp": {  };
  "tableGrid.confirmTranspose": {  };
  "tableGrid.copyRangeHtml": {  };
  "tableGrid.copyRangeTsv": {  };
  "tableGrid.copyRangeCsv": {  };
  "tableGrid.copyWholeTableHtml": {  };
  "tableGrid.copyWholeTableTsv": {  };
  "tableGrid.copyWholeTableCsv": {  };
  "tableGrid.cutRange": {  };
  "tableGrid.cutRangeTsv": {  };
  "tableGrid.editSource": {  };
  "tableGrid.pastePreviewLabel": {  };
  "proofreading.categoryCharacter": {  };
  "proofreading.categoryTypo": {  };
  "proofreading.categoryPair": {  };
  "proofreading.categorySensitive": {  };
  "proofreading.optionsShapeInvalid": {  };
  "proofreading.ruleFormatInvalid": {  };
  "proofreading.allowlistFormatInvalid": {  };
  "proofreading.sharedDictionaryOriginMissing": {  };
  "proofreading.allowlistBudgetExceeded": {  };
  "proofreading.allowlistTermInvalid": {  };
  "proofreading.localTitle": {  };
  "proofreading.preferencesSaveFailed": {  };
  "proofreading.selectionRequired": {  };
  "proofreading.scanning": {  };
  "proofreading.scanBasisChanged": {  };
  "proofreading.scanSummary": { p0: number; p1: number; p2: string };
  "proofreading.partialScopeSuffix": {  };
  "proofreading.annotationBasisChanged": {  };
  "proofreading.saveBeforeAnnotations": {  };
  "proofreading.annotationBatchRange": {  };
  "proofreading.ignoreOperation": {  };
  "proofreading.annotateOperation": {  };
  "proofreading.ignoreSaved": {  };
  "proofreading.annotationsSaved": {  };
  "proofreading.help": {  };
  "proofreading.languagesPlaceholder": {  };
  "proofreading.languagesUpdated": {  };
  "proofreading.languagesLabel": {  };
  "proofreading.languageIndependenceHelp": {  };
  "proofreading.loadSharedSuggestions": {  };
  "proofreading.sharedSuggestionsLoaded": {  };
  "proofreading.noSharedSuggestions": {  };
  "proofreading.sharedSuggestionsSummary": { p0: string; p1: string };
  "proofreading.adoptSharedSuggestions": {  };
  "proofreading.sharedSuggestionsAdopted": {  };
  "proofreading.dictionarySummary": { p0: number };
  "proofreading.localDictionaryHelp": {  };
  "proofreading.sessionDictionaryHelp": {  };
  "proofreading.ruleFileTooLarge": {  };
  "proofreading.rulesImported": { p0: number; p1: number };
  "proofreading.importRulesLabel": {  };
  "proofreading.exportRules": {  };
  "proofreading.ruleCategory": {  };
  "proofreading.ruleTerm": {  };
  "proofreading.ruleHasReplacement": {  };
  "proofreading.ruleReplacement": {  };
  "proofreading.ruleMessage": {  };
  "proofreading.addRule": {  };
  "proofreading.ruleTermRequired": {  };
  "proofreading.addRuleScopeHelp": {  };
  "proofreading.confirmUniversalRule": {  };
  "proofreading.deleteRule": {  };
  "proofreading.unconfirmedAllowlist": { p0: string };
  "proofreading.confirmUniversalAllowlist": {  };
  "proofreading.universalAllowlistLabel": {  };
  "proofreading.scopedAllowlistEntry": { p0: string; p1: string };
  "proofreading.scopeDocument": {  };
  "proofreading.scopeSelection": {  };
  "proofreading.scanBusy": {  };
  "proofreading.startScan": {  };
  "proofreading.languageCoverageTitle": {  };
  "proofreading.languageCoverageEntry": { p0: string; p1: string; p2: string; p3: string; p4: string };
  "proofreading.languageRegionUnknown": {  };
  "proofreading.languageOriginSource": {  };
  "proofreading.languageOriginExplicit": {  };
  "proofreading.languageOriginExplicitMixed": {  };
  "proofreading.universalBuiltinRules": {  };
  "proofreading.noDictionaryScopeExclusions": {  };
  "proofreading.oldResultsHelp": {  };
  "proofreading.allCategories": {  };
  "proofreading.selectLocatedCategoryResults": {  };
  "proofreading.clearSelection": {  };
  "proofreading.annotateSelected": {  };
  "proofreading.ignoreSelected": {  };
  "proofreading.replacementSuggestion": { p0: string; p1: string; p2: string };
  "proofreading.manualFormattingReviewSuffix": {  };
  "proofreading.findingRecorded": {  };
  "proofreading.findingLocationUnavailable": {  };
  "proofreading.locateFinding": {  };
  "proofreading.findingExpired": {  };
  "knowledge.locationMapped": {  };
  "knowledge.locationNeedsRelocation": {  };
  "knowledge.locationAmbiguous": {  };
  "knowledge.targetExpired": {  };
  "knowledge.targetUnavailable": {  };
  "knowledge.targetValid": {  };
  "knowledge.targetMissing": {  };
  "knowledge.paragraphLabelMissing": {  };
  "knowledge.addressInvalid": {  };
  "knowledge.externalLink": {  };
  "knowledge.formStableId": {  };
  "knowledge.formSourceRelative": {  };
  "knowledge.formLibraryPath": {  };
  "knowledge.formAbsolutePath": {  };
  "knowledge.untitledNoteFallback": {  };
  "knowledge.layoutNeedsPagedPreview": {  };
  "knowledge.title": {  };
  "knowledge.proofreadingApiUnavailable": {  };
  "knowledge.diagnosticBasisChanged": {  };
  "knowledge.propertyOwnerOpenedNoSource": {  };
  "knowledge.sourceOpenedBodyChanged": {  };
  "knowledge.copied": {  };
  "knowledge.checkCompleteChanges": {  };
  "knowledge.operationCreate": {  };
  "knowledge.operationWrite": {  };
  "knowledge.operationUpdate": {  };
  "knowledge.operationRecycle": {  };
  "knowledge.operationRestore": {  };
  "knowledge.operationRemoveOriginal": {  };
  "knowledge.operationMoveOut": {  };
  "knowledge.operationMoveToNew": {  };
  "knowledge.operationBackupTo": {  };
  "knowledge.operationWriteImport": {  };
  "knowledge.operationUpdateStyle": {  };
  "knowledge.recyclePreviewDescription": {  };
  "knowledge.copyPreviewDescription": {  };
  "knowledge.sharedDraftPreviewDescription": {  };
  "knowledge.fileChangeCount": { p0: number };
  "knowledge.changeFallback": {  };
  "knowledge.byteCount": { p0: string };
  "knowledge.selectedRangeChanges": {  };
  "knowledge.originalContent": {  };
  "knowledge.afterApply": {  };
  "knowledge.targetSourceElement": {  };
  "knowledge.targetSourceRange": {  };
  "knowledge.targetPdfRectangle": { p0: string; p1: string; p2: string; p3: string; p4: string };
  "knowledge.targetImageRectangle": { p0: string; p1: string; p2: string; p3: string };
  "knowledge.targetMediaTicks": { p0: string; p1: string; p2: string; p3: string };
  "knowledge.exactTargetFrozenByPreparation": {  };
  "knowledge.beforeChange": {  };
  "knowledge.afterChange": {  };
  "knowledge.discussionBody": { p0: string };
  "knowledge.discussionState": { p0: string };
  "knowledge.suggestedText": { p0: string };
  "knowledge.suggestionState": { p0: string };
  "knowledge.notRegistered": {  };
  "knowledge.templateName": { p0: string };
  "knowledge.templatePurpose": { p0: string };
  "knowledge.sourcePath": { p0: string };
  "knowledge.wholeTemplateNoParameters": {  };
  "knowledge.parameterRequired": {  };
  "knowledge.parameterDefaultNone": {  };
  "knowledge.parameterDefaultBoolean": { p0: string };
  "knowledge.parameterDefaultValue": { p0: string };
  "knowledge.emptyString": {  };
  "knowledge.parameterDefaultInPreparedResult": {  };
  "knowledge.parameterSummary": { p0: string; p1: string; p2: string; p3: string };
  "knowledge.parameterMarkup": {  };
  "knowledge.parameterString": {  };
  "knowledge.parameterBoolean": {  };
  "knowledge.parameterInteger": {  };
  "knowledge.templateRegistrationChanges": {  };
  "knowledge.fileContent": {  };
  "knowledge.annotationChanges": {  };
  "knowledge.newAnnotation": {  };
  "knowledge.bodyChanges": {  };
  "knowledge.suggestionStatus": {  };
  "knowledge.suggestionReconfirmDescription": {  };
  "knowledge.newTarget": { p0: string };
  "knowledge.sourceBefore": {  };
  "knowledge.sourceAfter": {  };
  "knowledge.annotationBefore": {  };
  "knowledge.annotationAfter": {  };
  "knowledge.discussionBefore": {  };
  "knowledge.discussionAfter": {  };
  "knowledge.changeDescription": {  };
  "knowledge.target": {  };
  "knowledge.selectedText": {  };
  "knowledge.completeNativeLink": {  };
  "knowledge.discussionStatus": {  };
  "knowledge.storedExcerpt": {  };
  "knowledge.suggestionText": {  };
  "knowledge.lossesAndUnsupportedContent": {  };
  "knowledge.preparedResultFixed": {  };
  "knowledge.viewPreparedDetails": {  };
  "knowledge.confirmApply": {  };
  "knowledge.previousOperationUnconfirmed": {  };
  "knowledge.preparingExactChanges": {  };
  "knowledge.openCurrentNoteFirst": {  };
  "knowledge.switchToEditingForReferences": {  };
  "knowledge.inputEnteredSharedDraft": {  };
  "knowledge.draftOrNoteChangedDuringPreparation": {  };
  "knowledge.cancelledInputRetained": {  };
  "knowledge.draftChangedBeforeConfirmation": {  };
  "knowledge.operationUnconfirmedRetained": {  };
  "knowledge.operationIncomplete": { p0: string };
  "knowledge.operationCompleted": {  };
  "knowledge.originalOperationStatus": { p0: string };
  "knowledge.convertNativeLink": {  };
  "knowledge.convertPotentialLink": {  };
  "knowledge.openSelectedCandidate": {  };
  "knowledge.selectExactLinkTarget": {  };
  "knowledge.noteTitle": {  };
  "knowledge.nameField": {  };
  "knowledge.headingText": {  };
  "knowledge.stableLabel": {  };
  "knowledge.excludeTarget": {  };
  "knowledge.excludeExactTargetDescription": { p0: string; p1: string; p2: string };
  "knowledge.scopeThisNote": {  };
  "knowledge.scopePersonalLibrary": {  };
  "knowledge.readOnlyDiscoveryNoWritableRange": {  };
  "knowledge.readingCanViewCandidates": {  };
  "knowledge.ignoreTerm": {  };
  "knowledge.ignoreExactTermDescription": { p0: string; p1: string };
  "knowledge.potentialLinkTargets": {  };
  "knowledge.linkProblemHint": { p0: string };
  "knowledge.potentialLinkHints": {  };
  "knowledge.mentionCandidateTargetCount": { p0: string; p1: number };
  "knowledge.overlappingRangeOverflow": { p0: number };
  "knowledge.issueHintPreferenceSaveFailed": {  };
  "knowledge.showBodyIssueHints": {  };
  "knowledge.linkIndexUnavailable": {  };
  "knowledge.authorizedScanPartialKnownLinks": {  };
  "knowledge.authorizedScanComplete": {  };
  "knowledge.ordinaryNoteLinks": {  };
  "knowledge.bibliographyCitations": {  };
  "knowledge.currentNoteCrossReferences": {  };
  "knowledge.propertyRelationships": {  };
  "knowledge.relationshipCategory": {  };
  "knowledge.inDocumentAndUnclassifiedReferences": {  };
  "knowledge.referenceClassificationDescription": {  };
  "knowledge.currentNativeInternalReference": {  };
  "knowledge.internalLinkSourceSlot": {  };
  "knowledge.nativeReferenceSourceUnclassified": {  };
  "knowledge.outgoingLinks": {  };
  "knowledge.idBacklinks": {  };
  "knowledge.currentPathResolvedIncoming": {  };
  "knowledge.scopeHasNoLinks": {  };
  "knowledge.noneFoundScanIncomplete": {  };
  "knowledge.authorizedTitleOriginalBodyText": { p0: string };
  "knowledge.copyAddress": {  };
  "knowledge.copyCompleteLink": {  };
  "knowledge.linkConversionForm": {  };
  "knowledge.convert": {  };
  "knowledge.convertLinkForm": {  };
  "knowledge.linkChangedBeforeCopy": {  };
  "knowledge.copySelectedAddress": {  };
  "knowledge.copySelectedCompleteLink": {  };
  "knowledge.linkBasisChangedBeforeCopy": {  };
  "knowledge.copyStableAppUri": {  };
  "knowledge.copyStableNativeTypstLink": {  };
  "knowledge.copyWebDeepLinkUnavailable": {  };
  "knowledge.webDeepLinkRoutesUnconfigured": {  };
  "knowledge.updateLinkTextToCurrentTitle": {  };
  "knowledge.updateSelectedLinkDisplayText": {  };
  "knowledge.readingCanCopyLinks": {  };
  "knowledge.linkQuickConversionUnavailable": {  };
  "knowledge.linksInReadingPreview": {  };
  "knowledge.compiledDisplayLinksDescription": {  };
  "knowledge.previewNoDisplayLinks": {  };
  "knowledge.readOnlyDisplayOccurrence": { p0: number };
  "knowledge.copyDisplayedAddress": {  };
  "knowledge.outgoingPropertyReferences": {  };
  "knowledge.incomingPropertyReferences": {  };
  "knowledge.structuredReferencesDescription": {  };
  "knowledge.propertyReferenceScanPartial": {  };
  "knowledge.scopeHasNoPropertyReferences": {  };
  "knowledge.structuredProperty": {  };
  "knowledge.fieldLocationDetails": {  };
  "knowledge.mentionHintPreferenceSaveFailed": {  };
  "knowledge.showBodyDoubleUnderlineHints": {  };
  "knowledge.titlesNamesStableFragments": {  };
  "knowledge.noteTitlesNamesOnly": {  };
  "knowledge.stableFragmentsOnly": {  };
  "knowledge.candidateScope": {  };
  "knowledge.exclusionRuleScope": {  };
  "knowledge.mentionScanDescription": {  };
  "knowledge.allMentionTargetsListed": {  };
  "knowledge.mentionScanUnavailable": {  };
  "knowledge.mentionScanPartialAllKnown": {  };
  "knowledge.authorizedScanCompleted": {  };
  "knowledge.scopeHasNoPotentialLinks": {  };
  "knowledge.moreOverlapsSuffix": {  };
  "knowledge.resourceRegion": {  };
  "knowledge.selectActualResourceRegionDescription": {  };
  "knowledge.resourcePreviewUnavailable": {  };
  "knowledge.annotationFileStatus": { p0: string };
  "knowledge.addIndependentAnnotation": {  };
  "knowledge.currentExactSelection": {  };
  "knowledge.currentSelectedElement": {  };
  "knowledge.mediaRegionTarget": {  };
  "knowledge.captureCurrentSelection": {  };
  "knowledge.sourceRangeValidationHint": { p0: number; p1: number; p2: string };
  "knowledge.saveSourceThenReselect": {  };
  "knowledge.revalidateExactSourceOnCommit": {  };
  "knowledge.selectExactSourceRange": {  };
  "knowledge.purpose": {  };
  "knowledge.discussionPlaceholder": {  };
  "knowledge.replacementTextPlaceholder": {  };
  "knowledge.acceptSuggestionTransactionDescription": {  };
  "knowledge.prepareSaveAnnotation": {  };
  "knowledge.annotationContentRequired": {  };
  "knowledge.selectExactResourceRegion": {  };
  "knowledge.selectionSourceVersionChanged": {  };
  "knowledge.selectionElementRoleUnverified": {  };
  "knowledge.saveIndependentAnnotation": {  };
  "knowledge.discussionsAndSuggestions": {  };
  "knowledge.noReadableAnnotations": {  };
  "knowledge.reopenDiscussion": {  };
  "knowledge.resolveDiscussion": {  };
  "knowledge.updateDiscussionStatus": {  };
  "knowledge.returnToTarget": {  };
  "knowledge.sourceVersionChangedDiscussionRetained": {  };
  "knowledge.returnToMediaTarget": {  };
  "knowledge.currentNoteChangedDiscussionRetained": {  };
  "knowledge.exactMediaTargetUnavailable": {  };
  "knowledge.relocateToCurrentTarget": {  };
  "knowledge.selectCurrentExactResourceRegion": {  };
  "knowledge.selectCurrentExactTarget": {  };
  "knowledge.checkAndAccept": {  };
  "knowledge.applySuggestionAndAcceptance": {  };
  "knowledge.rejectChangeSuggestion": {  };
  "knowledge.reconfirmSuggestionTargetText": {  };
  "knowledge.reconfirmSuggestionDescription": {  };
  "knowledge.reconfirmedSuggestionText": {  };
  "knowledge.captureCurrentExactSelection": {  };
  "knowledge.selectedUtf16Range": { p0: number; p1: number };
  "knowledge.noExactSelection": {  };
  "knowledge.selectTargetBeforeCapture": {  };
  "knowledge.prepareReconfirmation": {  };
  "knowledge.saveSourceReselectSuggestion": {  };
  "knowledge.reconfirmSuggestionTargetAndText": {  };
  "knowledge.replyPlaceholder": {  };
  "knowledge.replyAnnotationLabel": { p0: string };
  "knowledge.saveReply": {  };
  "knowledge.saveAnnotationReply": {  };
  "knowledge.noteNodeActions": {  };
  "knowledge.nodeActionsDescription": {  };
  "knowledge.nodeActionsRequireLibraryNote": {  };
  "knowledge.newOrCopyName": {  };
  "knowledge.targetParentFullPath": {  };
  "knowledge.copyRetainUnmigratedReferences": {  };
  "knowledge.copyLossDescription": {  };
  "knowledge.saveDraftBeforeNodeAction": {  };
  "knowledge.copyIndependentNode": {  };
  "knowledge.libraryBackup": {  };
  "knowledge.libraryBackupDescription": {  };
  "knowledge.backupPathPlaceholder": {  };
  "knowledge.backupTargetFullPath": {  };
  "knowledge.prepareBackup": {  };
  "knowledge.createLibraryBackup": {  };
  "knowledge.recycleBin": {  };
  "knowledge.recycleBinDescription": {  };
  "knowledge.noReadableRecoveryRecords": {  };
  "knowledge.restoreName": {  };
  "knowledge.restoreParentDirectory": {  };
  "knowledge.prepareRestore": {  };
  "knowledge.restoreNoteNode": {  };
  "knowledge.exactIntegerPlaceholder": {  };
  "knowledge.updateNativeTemplateRegistration": {  };
  "knowledge.registerCurrentNoteAsTemplate": {  };
  "knowledge.nativeTemplateRegistration": {  };
  "knowledge.templateRegistrationDescription": {  };
  "knowledge.templateNameLabel": {  };
  "knowledge.templatePurposeLabel": {  };
  "knowledge.saveBeforeTemplateRegistration": {  };
  "knowledge.parameterRangeCount": { p0: number };
  "knowledge.parameterStringLiteral": {  };
  "knowledge.parameterBooleanLiteral": {  };
  "knowledge.parameterIntegerLiteral": {  };
  "knowledge.removeParameter": {  };
  "knowledge.parameterNamePlaceholder": {  };
  "knowledge.completeStringLiteral": {  };
  "knowledge.parameterName": {  };
  "knowledge.parameterType": {  };
  "knowledge.allowNone": {  };
  "knowledge.requiredNoDefault": {  };
  "knowledge.provideDefault": {  };
  "knowledge.defaultNone": {  };
  "knowledge.defaultValue": {  };
  "knowledge.defaultContent": {  };
  "knowledge.addSelectionAsParameter": {  };
  "knowledge.saveSelectCompleteParameterRange": {  };
  "knowledge.existingParameterSourceChanged": {  };
  "knowledge.unusedParameterNameRequired": {  };
  "knowledge.parameterRangeOverlap": {  };
  "knowledge.defaultIntegerExactDecimal": {  };
  "knowledge.clearParameterRangesReselect": {  };
  "knowledge.prepareTemplateRegistrationUpdate": {  };
  "knowledge.prepareTemplateRegistration": {  };
  "knowledge.openSaveNativeNoteFirst": {  };
  "knowledge.templateNameRequired": {  };
  "knowledge.parameterSourceVersionChanged": {  };
  "knowledge.registerCurrentNativeNote": {  };
  "knowledge.registerNewTemplateInstead": {  };
  "knowledge.templateCreationDescription": {  };
  "knowledge.noCreationTemplates": {  };
  "knowledge.targetParentDirectory": {  };
  "knowledge.templateSourceVersionUnavailable": {  };
  "knowledge.updateCurrentTemplateRegistration": {  };
  "knowledge.useTemplateDefault": {  };
  "knowledge.omitParameter": {  };
  "knowledge.provideText": {  };
  "knowledge.useNone": {  };
  "knowledge.parameterInputMode": { p0: string };
  "knowledge.parameterValue": {  };
  "knowledge.nativeTemplateSource": {  };
  "knowledge.previewTemplate": {  };
  "knowledge.templateParametersOrDraftChanged": {  };
  "knowledge.prepareCreateAndOpen": {  };
  "knowledge.createNoteFromNativeTemplate": {  };
  "knowledge.graphBasisChanged": {  };
  "knowledge.authorSourceOpenedBodyChanged": {  };
  "knowledge.authorSourceOpenedEditField": { p0: string };
  "knowledge.headingBasisChanged": {  };
  "knowledge.generatedHeadingSourceUnavailable": {  };
  "knowledge.stopWaiting": {  };
  "knowledge.scanWaitStopped": {  };
  "knowledge.knowledgePanel": {  };
  "knowledge.relationships": {  };
  "knowledge.graph2d": {  };
  "knowledge.headingStructure": {  };
  "knowledge.insertCitation": {  };
  "knowledge.potentialLinks": {  };
  "knowledge.proofreading": {  };
  "knowledge.files": {  };
  "knowledge.templates": {  };
  "knowledge.originalOperationUnconfirmed": { p0: string };
  "knowledge.checkOriginalOperation": {  };
  "knowledge.openNoteToViewKnowledge": {  };
  "knowledge.openCurrentNoteLocalGraph": {  };
  "knowledge.citationBasisChanged": {  };
  "knowledge.readingAuthorizedKnowledge": {  };
  "knowledge.readBasisChanged": {  };
  "knowledge.scanFailedLastResultStale": { p0: string };
  "export.formatDoc": {  };
  "export.formatWps": {  };
  "export.formatPdfWithQueries": {  };
  "export.formatNative": {  };
  "export.formatBibtex": {  };
  "export.formatRis": {  };
  "export.formatExactTypst": {  };
  "export.externalConversionHostDescription": {  };
  "export.conversionLossCount": { p0: number };
  "export.fileSizeLimit": {  };
  "export.fileReadFailedInputRetained": {  };
  "export.viewFrozenInputFullPreview": {  };
  "export.detailFormat": {  };
  "export.detailLayoutTarget": {  };
  "export.detailParagraphCount": {  };
  "export.detailResultRowCount": {  };
  "export.detailColumnOrder": {  };
  "export.detailResultRows": {  };
  "export.detailWorksheet": {  };
  "export.detailName": {  };
  "export.detailPath": {  };
  "export.detailSourceByteLength": {  };
  "export.detailFile": {  };
  "export.detailFileCount": {  };
  "export.detailCompleteness": {  };
  "export.detailFreshness": {  };
  "export.detailDisplayLimited": {  };
  "export.detailStylePolicy": {  };
  "export.detailPublicationProperties": {  };
  "export.detailOriginalRecordKey": {  };
  "export.detailCompleteOriginalRecord": {  };
  "export.detailUnknownFieldsRetained": {  };
  "export.detailFieldProvenance": {  };
  "export.detailOriginalField": {  };
  "export.detailFieldConflicts": {  };
  "export.detailEmbeddedExactOriginal": {  };
  "export.detailExternalStandardValue": {  };
  "export.selectNativePackage": {  };
  "export.binaryDownloadUnavailable": {  };
  "export.title": {  };
  "export.noteInputFrozen": { p0: string; p1: number };
  "export.viewCurrentNativeSource": {  };
  "export.generateFile": {  };
  "export.embeddedQueryResultsFrozen": { p0: number };
  "export.queryInputFrozen": { p0: string; p1: number; p2: string; p3: string; p4: string };
  "export.completeScope": {  };
  "export.partialScope": {  };
  "export.resultLimitSuffix": {  };
  "export.freshnessUnconfirmedSuffix": {  };
  "export.useOutputTemplateStyle": {  };
  "export.retainNativeNoteStyle": {  };
  "export.outputFormat": {  };
  "export.reviewCommentsPendingChanges": {  };
  "export.wordReviewSavedBodyRequired": {  };
  "export.includeResolvedComments": {  };
  "export.recheckExecutionSoftware": {  };
  "export.externalConversionSoftware": {  };
  "export.legacyOutputConversionDescription": {  };
  "export.legacyImportConversionDescription": {  };
  "export.generateViewPreview": {  };
  "export.confirmFile": {  };
  "export.downloadConfirmedFile": {  };
  "export.cancelExternalConversion": {  };
  "export.optionalOfficeTemplate": {  };
  "export.acceptListedOutputLosses": {  };
  "export.importWordNativeBibliography": {  };
  "export.importCopyNamePlaceholder": {  };
  "export.inspectOriginalPreviewImport": {  };
  "export.createPreviewedCopy": {  };
  "export.importFormat": {  };
  "export.originalFile": {  };
  "export.importLocation": {  };
  "export.newCopyDirectoryName": {  };
  "export.importOriginalAndIdentityDescription": {  };
  "export.acceptImportPlanLosses": {  };
  "export.selectionChangedGenerateNewFrozenFile": {  };
  "export.failureInputOriginalRetained": { p0: string };
  "export.checkingExecutionHost": {  };
  "export.noBackendForDirection": {  };
  "export.originalBackendDirectionUnavailable": {  };
  "export.checkingExecutionSoftwareDirection": {  };
  "export.directionUnavailable": { p0: string };
  "export.legacyBackendNotReported": {  };
  "export.backendDirectionCapabilitiesIncomplete": {  };
  "export.externalCancellationRequested": {  };
  "export.notePropertiesUnreadable": {  };
  "export.checkingTemplateNoNewOutput": {  };
  "export.readingTemplateSlots": {  };
  "export.templateSlotsUnrecognized": {  };
  "export.templateStandardSlotsChecked": {  };
  "export.templateCheckedChooseContent": {  };
  "export.templateCheckFailedNoOutput": {  };
  "export.selectedTemplate": {  };
  "export.removeTemplate": {  };
  "export.recheckTemplate": {  };
  "export.templateNotAccepted": {  };
  "export.templateNoFillableSlots": {  };
  "export.templateSlotUnsupported": {  };
  "export.retainTemplateContent": {  };
  "export.noteBody": {  };
  "export.propertyChoice": { p0: string };
  "export.fixedTextThisOutput": {  };
  "export.frozenQueryResultThisOutput": {  };
  "export.retainExistingMapping": { p0: string };
  "export.slotContentControl": {  };
  "export.slotCellName": {  };
  "export.slotNamedRange": {  };
  "export.slotFixedText": { p0: string };
  "export.externalBackendUnavailable": {  };
  "export.checkingOriginalOutput": {  };
  "export.generatingVerifyingFrozenFile": {  };
  "export.generatedFileSize": { p0: string; p1: string };
  "export.fileInformation": {  };
  "export.fileId": { p0: string };
  "export.fileConfirmedSameBytes": {  };
  "export.exactFileGeneratedAwaitingConfirmation": {  };
  "export.confirmingSamePreviewedFile": {  };
  "export.fileConfirmedDownloadable": {  };
  "export.receivingVerifyingConfirmedFile": {  };
  "export.confirmedBytesHandedToBrowser": {  };
  "export.uploadedOriginalRetained": { p0: string; p1: string };
  "export.checkingWordCaptionsObjects": {  };
  "export.checkingBibliographyRecordsMapping": {  };
  "export.wordCaptionAnalysisIncomplete": {  };
  "export.wordOriginalCheckedCaptionDescription": {  };
  "export.bibliographyRecordCount": { p0: number };
  "export.viewBibliographyRecordsProvenanceConflicts": {  };
  "export.bibliographyConflictCount": { p0: number };
  "export.bibliographyConflictsRetained": {  };
  "export.bibliographyMappingChecked": {  };
  "export.captionProposalUnavailable": {  };
  "export.completeConflictFreeMappingRequired": {  };
  "export.recheckWordCaptions": {  };
  "export.recheckBibliographyOriginal": {  };
  "export.wordCaptionCandidateCount": { p0: number };
  "export.captionPairingDescription": {  };
  "export.noPairableSeqCaptions": {  };
  "export.chooseCaptionOwner": {  };
  "export.chooseCaptionKind": {  };
  "export.chooseCaptionPosition": {  };
  "export.captionKind": {  };
  "export.captionPosition": {  };
  "export.captionBodyEditable": {  };
  "export.confirmCaptionPairing": {  };
  "export.originalLocationRetainedAwaitingPreview": {  };
  "export.finishOriginalInspectionBeforePrepare": {  };
  "export.importLocationAndNameRequired": {  };
  "export.checkingOriginalPreparingImport": {  };
  "export.wordImportReviewCounts": { p0: number; p1: number };
  "export.wordRevisionsBaselineDescription": {  };
  "export.bodyPreviewTruncated": {  };
  "export.unlocatedRetainedOnOriginal": {  };
  "export.insertionPointOrReply": {  };
  "export.viewExternalConversionOriginalIntermediate": {  };
  "export.importPlanPrepared": {  };
  "export.committingSameImportPlan": {  };
  "export.importCommittedOpenedActualNote": {  };
  "export.importCommittedActualCopyDirectory": { p0: string };
  "export.importCommittedCannotOpenActualCopy": {  };
  "export.importCommittedReceiptLocationMissing": {  };
  "export.xlsxTemplateDescription": {  };
  "export.officeTemplateDescription": {  };
  "export.nativePackageDescription": {  };
  "export.formatNoOfficeTemplate": {  };
  "export.checkOriginalOutput": {  };
  "export.viewGeneratedFile": {  };
  "export.checkOriginalConfirmation": {  };
  "export.downloadSameFileAgain": {  };
  "export.checkOriginalImportPreview": {  };
  "export.refreshImportedCopy": {  };
  "export.checkOriginalImportResult": {  };
  "export.requestingCancellation": {  };
  "export.openNoteBeforeOutputImport": {  };
  "hostedLibrary.fullConfigurationSource": {  };
  "hostedLibrary.recoveryCacheRemovalFailed": {  };
  "hostedLibrary.catalogRoleEligibilityMissing": {  };
  "hostedLibrary.configurationRole": {  };
  "hostedLibrary.configurationAndDefaultStyle": {  };
  "hostedLibrary.configurationSeparateFromBody": {  };
  "hostedLibrary.styleExecutionGranted": {  };
  "hostedLibrary.styleExecutionNotGranted": {  };
  "hostedLibrary.roleUnreadable": {  };
  "hostedLibrary.originalOperationNeedsCheck": {  };
  "hostedLibrary.selectRoleReadExactConfiguration": {  };
  "hostedLibrary.operationIncompleteInputRetained": {  };
  "hostedLibrary.readRoleOrSourceMismatch": {  };
  "hostedLibrary.serverBasisChangedCompare": {  };
  "hostedLibrary.exactConfigurationRead": {  };
  "hostedLibrary.readButRecoveryUnavailable": {  };
  "hostedLibrary.newInputOriginalRequestFrozen": {  };
  "hostedLibrary.inputRetainedNotPrepared": {  };
  "hostedLibrary.inputRecoveryRequiredBeforeSend": {  };
  "hostedLibrary.readWritableConfigurationFirst": {  };
  "hostedLibrary.originalOperationPersistenceFailed": { p0: string };
  "hostedLibrary.checkPreparedPreviewContextChanged": {  };
  "hostedLibrary.planPreparedCheckExactSource": {  };
  "hostedLibrary.originalOperationStatus": { p0: string };
  "hostedLibrary.operationCommittedRereadBasis": {  };
  "hostedLibrary.operationEndedRereadBasis": {  };
  "hostedLibrary.receiptCacheUpdateFailed": { p0: string; p1: string };
  "hostedLibrary.recoveryUnparseable": {  };
  "hostedLibrary.discardCorruptRecovery": {  };
  "hostedLibrary.configurationInstalled": {  };
  "hostedLibrary.roleNotInstalledExplicitCreate": {  };
  "hostedLibrary.automaticallyApplyDefaultStyle": {  };
  "hostedLibrary.enableHostedStyle": {  };
  "hostedLibrary.nativeStyleControls": {  };
  "hostedLibrary.styleControlLabel": { p0: string };
  "hostedLibrary.styleControlsSourceBoundary": {  };
  "hostedLibrary.unmappedOriginalControl": { p0: string; p1: string };
  "hostedLibrary.discardOriginalControlInput": { p0: string };
  "hostedLibrary.discardControlInputUseSource": {  };
  "hostedLibrary.siblingReorderGranted": {  };
  "hostedLibrary.siblingReorderNotGranted": {  };
  "hostedLibrary.sharedProcessingSuggestions": {  };
  "hostedLibrary.sharedProcessingAndVocabulary": {  };
  "hostedLibrary.sharedProcessingDescription": {  };
  "hostedLibrary.settingsVersionUnsupported": {  };
  "hostedLibrary.addSharedProcessingSuggestion": {  };
  "hostedLibrary.defaultProcessingLanguages": {  };
  "hostedLibrary.processingRuleSummary": { p0: number; p1: number };
  "hostedLibrary.processingSettingsCannotParseSafely": {  };
  "hostedLibrary.fullNativeStyleSource": {  };
  "hostedLibrary.fullJsonConfigurationSource": {  };
  "hostedLibrary.configurationBasisChangedBothRetained": {  };
  "hostedLibrary.originalReadBasis": {  };
  "hostedLibrary.currentServerConfiguration": {  };
  "hostedLibrary.confirmCurrentSourceAsNewBasis": {  };
  "hostedLibrary.checkOriginalBeforeNewBasis": {  };
  "hostedLibrary.hostedAuthorSiblingOrder": {  };
  "hostedLibrary.authorSiblingOrder": {  };
  "hostedLibrary.authorOrderDescription": {  };
  "hostedLibrary.authorOrderParent": {  };
  "hostedLibrary.readCompleteAuthorChildren": {  };
  "hostedLibrary.childrenOrSettingsBasisChanged": {  };
  "hostedLibrary.noAuthorizedNavigationParent": {  };
  "hostedLibrary.childrenIncompleteCannotReorder": {  };
  "hostedLibrary.jsonIncomplete": {  };
  "hostedLibrary.parentOrderNotReferenceArray": {  };
  "hostedLibrary.originalStableObject": {  };
  "hostedLibrary.jsonChangedInputNotOverwritten": {  };
  "hostedLibrary.navigationOrdersInvalid": {  };
  "hostedLibrary.authorOrderAction": { p0: string; p1: string };
  "hostedLibrary.readConfiguration": {  };
  "hostedLibrary.prepareConfigurationChanges": {  };
  "hostedLibrary.originalConfigurationReceipt": { p0: string; p1: string; p2: string };
  "hostedLibrary.committedFactNotCurrentBasisSuffix": {  };
  "hostedLibrary.notTreatedAsSavedSuffix": {  };
  "hostedLibrary.checkOriginalConfigurationOperation": {  };
  "hostedLibrary.configurationBeforeOriginalPlan": {  };
  "hostedLibrary.configurationAfterOriginalPlan": {  };
  "hostedLibrary.originalPlanLibraryStyle": { p0: string };
  "hostedLibrary.styleEnabled": {  };
  "hostedLibrary.styleDisabled": {  };
  "hostedLibrary.inputDiffersFromFrozenProposal": {  };
  "hostedLibrary.queryOriginalConfigurationOperation": {  };
  "hostedLibrary.retryOriginalPrepareRequest": {  };
  "hostedLibrary.endOriginalOperationKeepInput": {  };
  "hostedLibrary.retryOriginalCommitRequest": {  };
  "hostedLibrary.confirmOriginalConfigurationPlan": {  };
  "hostedLinks.targetCurrentlyUnavailable": {  };
  "hostedLinks.targetNotFoundInAuthorizedScope": {  };
  "hostedLinks.targetOrFragmentAmbiguous": {  };
  "hostedLinks.targetFragmentMissing": {  };
  "hostedLinks.originalAddressInvalid": {  };
  "hostedLinks.externalAddress": {  };
  "hostedLinks.inDocumentReference": {  };
  "hostedLinks.propertyOwnerOpenedNoExactSource": {  };
  "hostedLinks.sourceNoteOpenedBodyChanged": {  };
  "hostedLinks.readLinksMentions": {  };
  "hostedLinks.stopWaitingForScan": {  };
  "hostedLinks.scanWaitStopped": {  };
  "hostedLinks.authorizedScanScopeDescription": {  };
  "hostedLinks.linksAndPotentialMentions": {  };
  "hostedLinks.scanFailedRetainedResultStale": {  };
  "hostedLinks.readIncompleteDraftLinksRetained": {  };
  "hostedLinks.authorizationChangedReconnect": {  };
  "hostedLinks.openAuthorizedNoteFirst": {  };
  "hostedLinks.fieldOrDictionaryScopeUnconfirmed": {  };
  "hostedLinks.linkScopeOrFormatUnconfirmed": {  };
  "hostedLinks.linksReadForAuthorizedScope": {  };
  "hostedLinks.scanIncompleteConfirmedResultsOnly": {  };
  "hostedLinks.draftOrDisplayBasisChanged": {  };
  "hostedLinks.inputChangedBeforeConversion": {  };
  "hostedLinks.conversionRequiresWritableCheckedDraft": {  };
  "hostedLinks.conversionAddedToDraftUndo": {  };
  "hostedLinks.draftChangedBeforeCopy": {  };
  "hostedLinks.copyReceiptOriginalLinkMismatch": {  };
  "hostedLinks.fullNativeLinkCopied": {  };
  "hostedLinks.targetAddressCopied": {  };
  "hostedLinks.openAuthorizedTarget": {  };
  "hostedLinks.openSourceNote": {  };
  "hostedLinks.selectSourceOccurrence": {  };
  "hostedLinks.linkAddressForm": { p0: string };
  "hostedLinks.retainOriginal": {  };
  "hostedLinks.convertThisLink": {  };
  "hostedLinks.copyTargetAddress": {  };
  "hostedLinks.mentionTextRange": { p0: string; p1: number; p2: number };
  "hostedLinks.openCandidate": {  };
  "hostedLinks.convertRangeToLink": { p0: string; p1: string };
  "hostedLinks.excludeTargetDescription": { p0: string; p1: string; p2: string };
  "hostedLinks.pageAuthorizationScope": {  };
  "hostedLinks.ignoreTermDescription": { p0: string; p1: string };
  "hostedLinks.mentionNoUniqueWritableRange": {  };
  "hostedLinks.relationshipGraph": {  };
  "hostedLinks.authorSourceOpenedEditAuthorizedField": { p0: string };
  "hostedLinks.generatedHeadingAddressUnavailable": {  };
  "hostedLinks.stableIdBacklinks": {  };
  "hostedLinks.currentPathIncomingLinks": {  };
  "hostedLinks.partialScanNoConfirmedResults": {  };
  "hostedLinks.authorizedScopeNoResults": {  };
  "hostedLinks.compiledHtmlLinks": {  };
  "hostedLinks.compiledOccurrenceReadOnly": {  };
  "hostedLinks.propertyReferences": {  };
  "hostedLinks.authorizedExactFieldReferencesOnly": {  };
  "hostedLinks.propertyReferenceResolutionIncomplete": {  };
  "hostedLinks.showPotentialMentions": {  };
  "hostedLinks.potentialMentions": {  };
  "hostedLinks.potentialMentionDescription": {  };
  "hostedLinks.titlesNamesOnly": {  };
  "hostedLinks.textOrDictionaryIncomplete": {  };
  "hostedLinks.logicalFragmentPartiallyScanned": {  };
  "relationshipDiagnostics.personalRulePreview": {  };
  "relationshipDiagnostics.personalRulePreviewSummary": { p0: number };
  "relationshipDiagnostics.savePersonalRule": {  };
  "relationshipDiagnostics.ruleSaveFailedPreviewRetained": {  };
  "relationshipDiagnostics.personalRuleCount": { p0: number };
  "relationshipDiagnostics.ruleIgnoreIssue": {  };
  "relationshipDiagnostics.ruleExpectedIsolation": {  };
  "relationshipDiagnostics.ruleIgnoreTerm": {  };
  "relationshipDiagnostics.ruleExcludeTarget": {  };
  "relationshipDiagnostics.scopeAuthorizedRange": {  };
  "relationshipDiagnostics.removeRule": {  };
  "relationshipDiagnostics.preferenceSaveFailedRetry": {  };
  "relationshipDiagnostics.undoPreferenceChange": {  };
  "relationshipDiagnostics.preferenceSaveFailedOriginalRetained": {  };
  "relationshipDiagnostics.issueMissingInternalFragment": {  };
  "relationshipDiagnostics.issueAmbiguousTargetOrFragment": {  };
  "relationshipDiagnostics.issueUnavailableTargetOrFragment": {  };
  "relationshipDiagnostics.relationshipDiagnostics": {  };
  "relationshipDiagnostics.notScannedRefresh": {  };
  "relationshipDiagnostics.scanScopeSummary": { p0: string; p1: number };
  "relationshipDiagnostics.declaredScopeComplete": {  };
  "relationshipDiagnostics.scanIncompleteIsolationUnproven": {  };
  "relationshipDiagnostics.relationshipResultTabs": {  };
  "relationshipDiagnostics.visibleKnownIssueCounts": { p0: number; p1: number };
  "relationshipDiagnostics.searchNoMatch": {  };
  "relationshipDiagnostics.filterNoResults": {  };
  "relationshipDiagnostics.emptyAuthorizedScope": {  };
  "relationshipDiagnostics.noLinkIssuesInScope": {  };
  "relationshipDiagnostics.partialScanNoIssues": {  };
  "relationshipDiagnostics.propertyOwnerNoExactSource": { p0: string };
  "relationshipDiagnostics.locateSource": {  };
  "relationshipDiagnostics.targetExistsFragmentIndependent": {  };
  "relationshipDiagnostics.openTargetNoteOnly": {  };
  "relationshipDiagnostics.ignoreThisIssue": {  };
  "relationshipDiagnostics.ignoreIssueScopeDescription": { p0: string; p1: string; p2: string };
  "relationshipDiagnostics.ignoredActualConnectionRetained": {  };
  "relationshipDiagnostics.visibleCheckedNodeCounts": { p0: number; p1: number };
  "relationshipDiagnostics.filterNoKnownResults": {  };
  "relationshipDiagnostics.authorizedNodeNoDirectory": {  };
  "relationshipDiagnostics.resultsGroup": {  };
  "relationshipDiagnostics.stateActuallyIsolated": {  };
  "relationshipDiagnostics.stateInvalidOutgoing": {  };
  "relationshipDiagnostics.stateIncompleteIsolationUnproven": {  };
  "relationshipDiagnostics.stateConnected": {  };
  "relationshipDiagnostics.nodeConnectionSummary": { p0: string; p1: number; p2: number; p3: number; p4: string; p5: string };
  "relationshipDiagnostics.noKnownIncomingSuffix": {  };
  "relationshipDiagnostics.expectedIsolationSuffix": {  };
  "relationshipDiagnostics.markExpectedIsolation": {  };
  "relationshipDiagnostics.exactObjectDescription": { p0: string; p1: string; p2: string };
  "relationshipDiagnostics.tabLinkIssues": {  };
  "relationshipDiagnostics.tabIsolatedNodes": {  };
  "relationshipDiagnostics.searchDiagnostics": {  };
  "relationshipDiagnostics.clearSearch": {  };
  "relationshipDiagnostics.issueGrouping": {  };
  "relationshipDiagnostics.groupByTarget": {  };
  "relationshipDiagnostics.groupBySource": {  };
  "relationshipDiagnostics.groupByOccurrence": {  };
  "relationshipDiagnostics.issueStatus": {  };
  "relationshipDiagnostics.allIssues": {  };
  "relationshipDiagnostics.isolationFilter": {  };
  "relationshipDiagnostics.isolatedInvalidIncomplete": {  };
  "relationshipDiagnostics.noIncomingIndependentFilter": {  };
  "relationshipDiagnostics.isolationLayout": {  };
  "relationshipDiagnostics.groupByDirectory": {  };
  "relationshipDiagnostics.includeIgnoredIssues": {  };
  "hostedShell.searchAuthorizedDocuments": {  };
  "hostedShell.searchDocumentsPlaceholder": {  };
  "hostedShell.documents": {  };
  "hostedShell.authorizedStableNoteLink": {  };
  "hostedShell.stableFragmentNavigation": {  };
  "hostedShell.hostedDocumentEditor": {  };
  "hostedShell.hostedNoteTimeline": {  };
  "hostedShell.personalUnuploadedInputOperations": {  };
  "hostedShell.hostedLibraryConfigurationStyles": {  };
  "hostedShell.hostedStructureOperations": {  };
  "hostedShell.authorizedFieldsQueries": {  };
  "hostedShell.hostedAdvancedQuery": {  };
  "hostedShell.hostedKnowledgeLinksMentions": {  };
  "hostedShell.hostedFormalCitations": {  };
  "hostedShell.hostedContentsTagsNavigation": {  };
  "hostedShell.hostedAnnotationsProofreading": {  };
  "hostedShell.hostedAuthorizedMediaResources": {  };
  "hostedShell.officeImportOutput": {  };
  "hostedShell.hostedNativeContentLiteratureImport": {  };
  "hostedShell.hostedFullRecoveryBackup": {  };
  "hostedShell.remoteWriting": {  };
  "hostedShell.logoutClearCache": {  };
  "hostedShell.connectSpace": {  };
  "hostedShell.credentialsDescription": {  };
  "hostedShell.accessCredentials": {  };
  "hostedShell.connect": {  };
  "hostedShell.notConnected": {  };
  "hostedShell.accessibleDocuments": {  };
  "hostedShell.search": {  };
  "hostedShell.allDocuments": {  };
  "hostedShell.sharedDraftUndoHint": {  };
  "hostedShell.preview": {  };
  "hostedShell.downloadSavedSource": {  };
  "hostedShell.saveHistory": {  };
  "hostedShell.retrievePersonalUnuploadedInput": {  };
  "hostedShell.rereadAndCheck": {  };
  "hostedShell.latexEquation": {  };
  "hostedShell.mermaidDiagram": {  };
  "hostedShell.copyStableNoteLink": {  };
  "hostedShell.compareKeepBothDrafts": {  };
  "hostedShell.comparisonDescription": {  };
  "hostedShell.confirmCurrentSaveBasis": {  };
  "error.reopenSource": {  };
  "error.openedSourceBasisUnqualified": {  };
  "error.sourceObjectChangedAfterOpen": {  };
  "error.sourceOutsideSelectedRoot": {  };
  "error.reopenFileSession": {  };
  "error.invalidDraftResolutionAction": {  };
  "error.reopenFile": {  };
  "error.reviewedMergeRequired": {  };
  "error.saveBaseUnknown": {  };
  "error.recoveredDraftBaseConflict": {  };
  "error.restoreBeforeSourceEdit": {  };
  "error.admittedNodeIdentityChanged": {  };
  "error.sourceChangedOutsideSession": {  };
  "error.openSourceFirst": {  };
  "error.saveAsTargetMustBeAbsent": {  };
  "error.privateCoreInstanceBusy": {  };
  "error.sourceNotUtf8": {  };
  "error.sourceByteLimit": {  };
  "error.sourceReadbackMismatch": {  };
  "error.nativeSourceFileRequired": {  };
  "error.invalidNoteName": {  };
  "error.invalidOperationIdentifier": {  };
  "error.absolutePathRequired": {  };
  "error.dotPathComponentsUnsupported": {  };
  "error.pathContainsNul": {  };
  "error.pathNamespaceUnsupported": {  };
  "error.pathAliasUnsupported": {  };
  "error.clientPreferencesConflict": {  };
  "error.clientPreferencesRevisionExhausted": {  };
  "error.clientPreferencesReadbackMismatch": {  };
  "error.clientPreferencesByteLimit": {  };
  "error.clientPreferencesRecordUnsupported": {  };
  "error.deviceNamespaceUnavailable": {  };
  "error.deviceIdentityMissingWithRecords": {  };
  "error.deviceBindingRecordInvalid": {  };
  "error.deviceBindingIdentityMismatch": {  };
  "error.deviceRecordByteLimit": {  };
  "error.deviceRecordChangedDuringRead": {  };
  "error.deviceCasDigestRequired": {  };
  "error.deviceStateConflict": {  };
  "error.deviceReadbackMissing": {  };
  "error.deviceReadbackUnknown": {  };
  "error.deviceNamespaceMemberLimit": {  };
  "error.deviceRecordNameNotUnicode": {  };
  "error.deviceNamespaceMemberUnsupported": {  };
  "error.deviceIdentityByteLimit": {  };
  "error.deviceIdentityUuidInvalid": {  };
  "error.deviceIdentityRecordUnsupported": {  };
  "error.deviceRecordValidatorUnavailable": {  };
  "error.deviceBindingPlatformUnsupported": {  };
  "error.fileServiceUnavailable": {  };
  "error.fileServiceIncomplete": {  };
  "error.responseEncodingFailed": {  };
  "error.fileSessionMissing": {  };
  "error.filePathMissing": {  };
  "error.dependencyRootMissing": {  };
  "error.fileSessionUnavailable": {  };
  "error.fileSessionExpired": {  };
  "error.hostAddressDisallowed": {  };
  "error.localSessionInvalid": {  };
  "error.launchRootUnavailable": {  };
  "error.launchPathUnavailable": {  };
  "error.creationOperationIdRequired": {  };
  "error.previewSourceByteLimit": {  };
  "error.compileServiceUnavailable": {  };
  "error.previewBusy": {  };
  "error.compileSessionUnavailable": {  };
  "error.frozenCompileInputLimit": {  };
  "error.notesFrozenInputLimit": {  };
  "error.notesDependencyReceiptInvalid": {  };
  "error.compilerInputUnavailable": {  };
  "error.compilerOutputUnavailable": {  };
  "error.compilerDiagnosticUnavailable": {  };
  "error.previewTimeout": {  };
  "error.compilerProcessFailed": {  };
  "error.compilerOutputInvalid": {  };
  "error.editPreviewStale": {  };
  "error.bodyInsertionUnavailable": {  };
  "error.sourceEditRequired": {  };
  "error.generatedContentReadOnly": {  };
  "error.editOriginMissing": {  };
  "error.editOriginBytesChanged": {  };
  "error.inlineEditOnly": {  };
  "error.headingLevelRange": {  };
  "error.bodyInsertionKindUnsupported": {  };
  "error.editCharacterBoundaryInvalid": {  };
  "error.linkKindUnsupported": {  };
  "error.fileLinkInvalid": {  };
  "error.linkSourcePathInvalid": {  };
  "error.filePathInvalid": {  };
  "error.linkTargetMissing": {  };
  "error.linkDependencyRootUnavailable": {  };
  "error.linkOutsideProjectRoot": {  };
  "error.ordinarySourceFileRequired": {  };
  "error.filePathUnsupported": {  };
  "error.localDrivePathRequired": {  };
  "error.compileIsolationCreateFailed": {  };
  "error.compileProcessHandleUnavailable": {  };
  "error.compileIsolationUnsupported": {  };
  "error.core.ioFailure": {  };
  "error.core.jsonFailure": {  };
  "error.core.authorOrder.siblingOrderRequiresCanonicalNodeRefOrDirectoryRefIdentities": {  };
  "error.core.authorOrder.workspaceSettingsRequireObjectWithVersion1": {  };
  "error.core.authorOrder.navigationOrdersMustObject": {  };
  "error.core.authorOrder.oneSettingsObjectCannotOrderMultipleWorkspaces": {  };
  "error.core.authorOrder.eachParentOrderMustArrayOfTypedReferences": {  };
  "error.core.authorOrder.navigationOrderExceeds5000MemberBudget": {  };
  "error.core.authorOrder.orderedChildMustTypedReference": {  };
  "error.core.authorOrder.orderedChildrenMustUniqueSameWorkspaceIdentitiesDistinctFromTheirParent": {  };
  "error.core.authorOrder.navigationOrderBelongsToAnotherWorkspace": {  };
  "error.core.authorOrder.orderedParentBelongsToAnotherWorkspace": {  };
  "error.core.authorOrder.parentNeedsOneCurrentAdmittedNavigationIdentity": {  };
  "error.core.authorOrder.parentHasNoLivePlacement": {  };
  "error.core.authorOrder.previouslyCommittedSettingsMissingRecoverOriginalObjectBeforeAuthorReordering": {  };
  "error.core.authorOrder.readExactNavigationSettingsSnapshotFirst": {  };
  "error.core.authorOrder.orderBasisBelongsToAnotherObject": {  };
  "error.core.authorOrder.previouslyCommittedSettingsCannotRecreatedFromEmptyOrderBasis": {  };
  "error.core.authorOrder.reorderingRequiresEveryCurrentAdmittedDirectChildExactlyOnce": {  };
  "error.core.authorOrder.cancelRequiresExactOriginalNavigationSettingsPlan": {  };
  "error.core.authorOrder.originalInstallationMayHaveEffectsInspectRecoveryInstead": {  };
  "error.core.authorOrder.recoverMissingCommittedSettingsBeforeWritingNewAuthorOrder": {  };
  "error.core.authorOrder.reorderingRequiresCompleteCurrentAdmittedDirectChildSet": {  };
  "error.core.authorOrder.orderedParentLostPlacement": {  };
  "error.core.authorOrder.siblingInventoryIncomplete": {  };
  "error.core.authorOrder.siblingDirectoryObservationExceededBudget": {  };
  "error.core.backend.namespaceComponentTooLong": {  };
  "error.core.backend.invalidWindowsOrdinalComparisonResult": {  };
  "error.core.backend.pathTooLong": {  };
  "error.core.backend.reparseOfflineOrCloudRecallObjectsNotQualifiedForBackend": {  };
  "error.core.backend.fileObjectHasWrongType": {  };
  "error.core.backend.filesWithHardLinkAliasesCannotWrittenByBackend": {  };
  "error.core.backend.cannotObtainStableVolumeGUIDPath": {  };
  "error.core.backend.directoryEnumerationReturnedIncompleteData": {  };
  "error.core.backend.truncatedDirectoryEntry": {  };
  "error.core.backend.invalidDirectoryEntryLength": {  };
  "error.core.backend.invalidDirectoryEntryOffset": {  };
  "error.core.backend.directoryEntryOverflow": {  };
  "error.core.backend.onlyExplicitLocalDrivePathsSupported": {  };
  "error.core.backend.selectedLocalVolumeCannotQualified": {  };
  "error.core.backend.writingLimitedToLocalNTFSVolumes": {  };
  "error.core.backend.pathOutsideProtectedVolume": {  };
  "error.core.backend.leafPathRequired": {  };
  "error.core.backend.directoryCrossedProtectedVolume": {  };
  "error.core.backend.sameObjectMovesRequireOneLocalNTFSVolume": {  };
  "error.core.backend.directoryCannotMovedIntoItselfOrDescendant": {  };
  "error.core.backend.invalidVolumePath": {  };
  "error.core.backend.expectedRelativeSourceDescendant": {  };
  "error.core.backend.missingPlacementFilename": {  };
  "error.core.backend.missingDescendantFilename": {  };
  "error.core.backend.missingRetirementFilename": {  };
  "error.core.backend.nonUTF8NamespaceComponent": {  };
  "error.core.backend.invalidNamespaceParticipantCount": {  };
  "error.core.backend.tooManyPlannedDirectories": {  };
  "error.core.backend.explicitLocalNTFSPathsRequired": {  };
  "error.core.backend.compoundPlacementRequiresOneNTFSVolume": {  };
  "error.core.backend.compoundRootsAndTargetParentsMustIndependent": {  };
  "error.core.backend.plannedDirectoryLacksAnchor": {  };
  "error.core.backend.compoundDirectoryCrossedProtectedVolume": {  };
  "error.core.backend.missingNamespaceParticipant": {  };
  "error.core.backend.missingSourceRoot": {  };
  "error.core.backend.missingFinalSourceRoot": {  };
  "error.core.backend.finalGuardNeedsBasenames": {  };
  "error.core.backend.finalParentNotRetained": {  };
  "error.core.backend.originalFinalSourceNotRetained": {  };
  "error.core.backend.finalSourceCanonicalWitnessNotOriginalFile": {  };
  "error.core.backend.finalSourceDirectoryChangedDuringGuardHandoff": {  };
  "error.core.backend.originalMovingRootNotRetained": {  };
  "error.core.backend.movingTargetHasNoParent": {  };
  "error.core.backend.movingTargetParentNotRetained": {  };
  "error.core.backend.movingTargetHasNoUTF8Name": {  };
  "error.core.backend.missingSourceParent": {  };
  "error.core.backend.sourceParentNotRetained": {  };
  "error.core.backend.plannedDirectoryHasNotBeenMaterialized": {  };
  "error.core.backend.retainedDirectoryLacksParent": {  };
  "error.core.backend.directoryParentNotProtected": {  };
  "error.core.backend.missingNamespaceParent": {  };
  "error.core.backend.plannedDirectoryAlreadyOccupied": {  };
  "error.core.backend.createdDirectoryParentNotProtected": {  };
  "error.core.backend.invalidDirectoryName": {  };
  "error.core.backend.outputParentNotProtected": {  };
  "error.core.backend.windowsBackendRequired": {  };
  "error.core.backend.mVPWriteBackendRequiresWindowsLocalNTFS": {  };
  "error.core.captureDraft.unpairedUTF16InputRetainedCompleteItBeforeCreatingUTF8AuthorSource": {  };
  "error.core.captureDraft.captureRecoveryExceedsBoundedRecordOrOwnerDomainBudget": {  };
  "error.core.captureDraft.captureIdentifiersRequireCanonicalLowercaseUUIDs": {  };
  "error.core.captureDraft.captureRevisionExhausted": {  };
  "error.core.captureDraft.captureTypeIDsInvalidOrDuplicated": {  };
  "error.core.captureDraft.captureFieldIdsInvalidOrDuplicated": {  };
  "error.core.captureDraft.captureTemplateIdentityInvalid": {  };
  "error.core.captureDraft.capturePathIndexNotExactUIInteger": {  };
  "error.core.captureDraft.captureRawInputAddressesInvalidOrDuplicated": {  };
  "error.core.captureDraft.captureFormBasisInvalid": {  };
  "error.core.captureDraft.captureNativeMembersDuplicated": {  };
  "error.core.captureDraft.captureActorInvalid": {  };
  "error.core.captureDraft.onlyLocalCaptureCanDeviceUnassigned": {  };
  "error.core.captureDraft.captureLibraryProvenanceInvalid": {  };
  "error.core.captureDraft.frozenCaptureWireRequestBindingOrInputRevisionInvalid": {  };
  "error.core.captureDraft.captureRecordMalformedOriginalBytesWerePreserved": {  };
  "error.core.captureDraft.captureRecordNotExactClosedCanonicalEncoding": {  };
  "error.core.captureDraft.captureVersionNamespaceOrRevisionInvalid": {  };
  "error.core.captureDraft.captureParentBelongsToAnotherLibrary": {  };
  "error.core.captureDraft.captureApprovedSlotInvalid": {  };
  "error.core.captureDraft.captureSchemaBelongsToAnotherLibrary": {  };
  "error.core.captureDraft.captureTargetAndOriginalScopeDiffer": {  };
  "error.core.captureDraft.unassignedCaptureCannotHaveSubmission": {  };
  "error.core.captureDraft.frozenRequestDoesNotNameOriginalCaptureTarget": {  };
  "error.core.captureDraft.frozenCaptureWireOrOriginalIdentityInvalid": {  };
  "error.core.captureDraft.frozenCaptureWireContainsTrailingData": {  };
  "error.core.captureDraft.invalidCaptureFilename": {  };
  "error.core.captureDraft.captureHeaderOwnerDiffersFromNamespace": {  };
  "error.core.captureDraft.captureScopeHeaderTruncated": {  };
  "error.core.captureDraft.invalidCaptureScopeHeader": {  };
  "error.core.captureDraft.captureScopeMustFirstField": {  };
  "error.core.captureDraft.captureScopeObjectMissing": {  };
  "error.core.captureDraft.captureScopeHeaderInvalid": {  };
  "error.core.captureDraft.captureScopeMetadataHasUnknownOrNoncanonicalMembers": {  };
  "error.core.captureDraft.captureScopeMustObject": {  };
  "error.core.captureDraft.captureOwnerDiffers": {  };
  "error.core.captureDraft.captureActorLibraryDiffers": {  };
  "error.core.captureDraft.captureScopeChangedDuringRead": {  };
  "error.core.captureDraft.invalidCaptureNamespaceMember": {  };
  "error.core.captureDraft.captureNamespaceContainsUnsupportedMember": {  };
  "error.core.captureDraft.captureOwnerNamespaceDiffers": {  };
  "error.core.captureDraft.captureDurableReadbackDiffers": {  };
  "error.core.captureDraft.invalidCaptureStagingMember": {  };
  "error.core.captureDraft.invalidCaptureStagingName": {  };
  "error.core.captureDraft.unrecognizedCaptureStagingMember": {  };
  "error.core.captureDraft.hostedCaptureCreationRequiresQualifiedLibraryTarget": {  };
  "error.core.captureDraft.captureIDAlreadyExists": {  };
  "error.core.captureDraft.captureMutationIdBelongsToDifferentInput": {  };
  "error.core.captureDraft.captureChangedInAnotherWriterOldAndNewInputMustRetained": {  };
  "error.core.captureDraft.pendingCaptureTargetImmutable": {  };
  "error.core.captureDraft.useSeparateCaptureDraftForAnotherLibrary": {  };
  "error.core.captureDraft.trustedCaptureLibraryDiffers": {  };
  "error.core.captureDraft.captureParentNeedsAdmittedStableIdentity": {  };
  "error.core.captureDraft.captureAlreadyHasPendingInputOrFrozenRevisionDiffers": {  };
  "error.core.captureDraft.selectActualCaptureLibraryFirst": {  };
  "error.core.captureDraft.captureNotBoundToLibrary": {  };
  "error.core.captureDraft.originalCaptureLibraryWasReplacedOrMoved": {  };
  "error.core.captureDraft.originalCaptureParentUnavailable": {  };
  "error.core.captureDraft.originalCaptureParentContainerWasReplaced": {  };
  "error.core.captureDraft.captureChangedBeforeCloseNoClosePermitWasIssued": {  };
  "error.core.compileDependencies.unknownNativeDependencyKind": {  };
  "error.core.compileDependencies.unknownNativeDependencyStatus": {  };
  "error.core.compileDependencies.nativeDependencyMustHaveOneBoundedProjectRelativePath": {  };
  "error.core.compileDependencies.nativeDependencyCannotContainEmptyOrDotPathComponents": {  };
  "error.core.compileDependencies.nativeDependencyMustStayInFrozenProject": {  };
  "error.core.compileDependencies.originalCompileCutUnavailable": {  };
  "error.core.compileDependencies.compileCutLacksOriginalDirectoryRoot": {  };
  "error.core.compileDependencies.useOriginalCompleteNativeCompileCut": {  };
  "error.core.compileDependencies.originalCompileCutBelongsToAnotherLibrary": {  };
  "error.core.compileDependencies.originalAdmittedCutExpired": {  };
  "error.core.compileDependencies.tooManyActualNativeDependencyObservations": {  };
  "error.core.compileDependencies.originalCompileInputBasisExpired": {  };
  "error.core.compileDependencies.originalCompileInputEscapedRoot": {  };
  "error.core.compileDependencies.competingOriginalBasesDescribeSameCompileInput": {  };
  "error.core.compileDependencies.actualInputCannotAlsoProducerOwnedVirtualFile": {  };
  "error.core.compileDependencies.producerOwnedVirtualInputCollidesWithOriginalAuthorObject": {  };
  "error.core.compileDependencies.loadedNativeInputWasAbsentFromOriginalCut": {  };
  "error.core.compileDependencies.loadedNativeInputHasNoOriginalCapturedBytes": {  };
  "error.core.compileDependencies.nativeDirectoryDependencyLacksParent": {  };
  "error.core.compileDependencies.originalDirectoryParentUnavailable": {  };
  "error.core.compileDependencies.originalCompileRootWasReplaced": {  };
  "error.core.compileDependencies.actualNativeDependencyChangedOriginalObjectBytesOrParent": {  };
  "error.core.compileDependencies.originalDirectoryInputWasReplacedOrReparented": {  };
  "error.core.compileDependencies.unavailableInputSOriginalParentWasReplaced": {  };
  "error.core.compileDependencies.actualNativeDependencyChangedDuringFinalReadDecision": {  };
  "error.core.compileDependencies.competingNativeDependencyVersions": {  };
  "error.core.compileDependencies.actualNativeDependenciesExceed64MiB": {  };
  "error.core.compileDependencies.nativeDependencyEscapedProject": {  };
  "error.core.compileDependencies.negativeInputHasNoOriginalDirectoryAnchor": {  };
  "error.core.compileDependencies.originalDirectoryEntryHasNoCompleteCapturedObject": {  };
  "error.core.compileDependencies.producerOwnedVirtualInputCollidesWithOriginalDirectory": {  };
  "error.core.compileDependencies.originallyUnavailableNativeInputSlotNowOccupied": {  };
  "error.core.desktopPreferences.desktopPreferencesBelongToAnotherRetainedDeviceIdentity": {  };
  "error.core.desktopPreferences.desktopPreferenceRevisionExhausted": {  };
  "error.core.desktopPreferences.desktopPreferenceReadbackDiffersRetainOriginalMutation": {  };
  "error.core.desktopPreferences.desktopPreferenceByteBudgetExceeded": {  };
  "error.core.desktopPreferences.invalidPreferenceDeviceUUID": {  };
  "error.core.desktopPreferences.unsupportedDesktopPreferenceRecord": {  };
  "error.core.deviceStateWindows.unexpectedTokenUserByteLength": {  };
  "error.core.deviceStateWindows.unexpectedWindowsSIDLength": {  };
  "error.core.deviceStateWindows.windowsSIDTextNotValidUTF16": {  };
  "error.core.deviceStateWindows.bindingByteBudgetExceeded": {  };
  "error.core.deviceStateWindows.unexpectedProtectedBindingLength": {  };
  "error.core.directoryIdentity.tagDisplayNameMustContain1To256Characters": {  };
  "error.core.directoryIdentity.typedNavigationReferenceRequired": {  };
  "error.core.directoryIdentity.unsupportedNavigationReferenceKind": {  };
  "error.core.directoryIdentity.navigationReferenceNeedsWorkspaceIdAndObjectID": {  };
  "error.core.directoryIdentity.navigationReferenceIDsMustUUIDs": {  };
  "error.core.directoryIdentity.originalNavigationReservationCannotQualifiedToAttemptAndLibrary": {  };
  "error.core.directoryIdentity.copiedDirectoryMarkerMustHaveOneAdmittedOriginalObjectBinding": {  };
  "error.core.directoryIdentity.directoryAdmissionRequiresOriginalCoreAllocation": {  };
  "error.core.directoryIdentity.directoryMarkerHasNoParent": {  };
  "error.core.directoryIdentity.directoryAllocationParentObjectOrMarkerDiffersFromOriginalProposal": {  };
  "error.core.directoryIdentity.directoryIdentityAdmissionCreateOnly": {  };
  "error.core.directoryIdentity.navigationTargetOutsideSelectedLibrary": {  };
  "error.core.directoryIdentity.navigationReferenceBelongsToDifferentWorkspace": {  };
  "error.core.directoryIdentity.originalNavigationPlanUnavailable": {  };
  "error.core.directoryIdentity.originalDirectoryReservationUnavailable": {  };
  "error.core.directoryIdentity.originalDirectoryReservationDiffers": {  };
  "error.core.directoryIdentity.originalTagReservationUnavailable": {  };
  "error.core.directoryIdentity.originalTagReservationDiffers": {  };
  "error.core.directoryIdentity.originalTagReferenceUnavailable": {  };
  "error.core.directoryIdentity.expectedOriginalNavigationOperation": {  };
  "error.core.directoryIdentity.originalDirectoryAllocationMissing": {  };
  "error.core.directoryIdentity.onlyExplicitlySelectedNonNodeContainerCanReceiveDirectoryIdentity": {  };
  "error.core.directoryIdentity.originalDirectoryAllocationBelongsToAnotherProposalOrDirectoryObject": {  };
  "error.core.directoryIdentity.admittedRegistryMissingRecoverOriginalObject": {  };
  "error.core.directoryIdentity.readTagRegistryBeforePreparing": {  };
  "error.core.directoryIdentity.tagRegistryBasisBelongsToAnotherRootOrRole": {  };
  "error.core.directoryIdentity.registryRequiresOriginalAcceptedPhysicalBinding": {  };
  "error.core.directoryIdentity.registryContainsUnadmittedTagIdOrReplacedRegistryObject": {  };
  "error.core.directoryIdentity.notSelectedTagsRole": {  };
  "error.core.directoryIdentity.frozenTagBytesDifferFromOriginalCapture": {  };
  "error.core.directoryIdentity.originalTagsObjectMissing": {  };
  "error.core.directoryIdentity.capturedTagsNotOriginalAcceptedRegistry": {  };
  "error.core.directoryIdentity.capturedTagNotAdmitted": {  };
  "error.core.directoryIdentity.importNeedsCompleteQualifiedTargetTagsObject": {  };
  "error.core.directoryIdentity.importedForestExceeds5000Tags": {  };
  "error.core.directoryIdentity.originalTagImportAllocationDiffers": {  };
  "error.core.directoryIdentity.tagChangesRequireTheirOriginalBasis": {  };
  "error.core.directoryIdentity.originalTagPlanUnavailable": {  };
  "error.core.directoryIdentity.originalTagBeforeImageDiffers": {  };
  "error.core.directoryIdentity.recoveredTagsLackTheirOriginalBinding": {  };
  "error.core.directoryIdentity.tagBeforeBytesDiffer": {  };
  "error.core.directoryIdentity.tagDeletionNotSupported": {  };
  "error.core.directoryIdentity.tagCreationNeedsOriginalCoreAllocation": {  };
  "error.core.directoryIdentity.newTagsDifferFromOriginalAllocation": {  };
  "error.core.directoryIdentity.onePlanCannotInstallTagsRoleTwice": {  };
  "error.core.directoryIdentity.tagAllocationBelongsToAnotherOriginalAuthorIntent": {  };
  "error.core.directoryIdentity.firstAssignmentNeedsExactSavedNoteBasis": {  };
  "error.core.directoryIdentity.originalSavedNoteChangedDuringAssignmentPreparation": {  };
  "error.core.directoryIdentity.originalTagAllocationMissing": {  };
  "error.core.directoryIdentity.tagRegistryAlreadyContains5000Entries": {  };
  "error.core.directoryIdentity.tagAllocationBelongsToAnotherProposalOrRegistryBasis": {  };
  "error.core.directoryIdentity.assignmentNeedsNote": {  };
  "error.core.directoryIdentity.assignmentMustTargetOriginalAdmittedNote": {  };
  "error.core.directoryIdentity.schemaNotUTF8": {  };
  "error.core.directoryIdentity.firstAssignmentRequiresInstalledWritableTagsField": {  };
  "error.core.directoryIdentity.existingTagInputInvalidOrUnavailablePreserveItBeforeAssigning": {  };
  "error.core.directoryIdentity.renameRequiresTagRefInSelectedWorkspace": {  };
  "error.core.directoryIdentity.selectedTagIdAbsentMatchingDisplayNamesNotReplacements": {  };
  "error.core.directoryIdentity.parentRequiresAdmittedTagRefInExactRegistry": {  };
  "error.core.directoryIdentity.moveRequiresTagRefInWorkspace": {  };
  "error.core.directoryIdentity.exactTagUnavailable": {  };
  "error.core.directoryIdentity.cancellationRequiresExactNavigationPlan": {  };
  "error.core.directoryIdentity.inspectOriginalOperationInstallationMayHaveEffects": {  };
  "error.core.directoryIdentity.originalNavigationPlanCannotQualified": {  };
  "error.core.draftRecovery.draftRecordExceedsByteBudget": {  };
  "error.core.draftRecovery.draftLibraryScopeDiffers": {  };
  "error.core.draftRecovery.draftObjectProvenanceDiffers": {  };
  "error.core.draftRecovery.sourcePositionHasNoCommittedDraftRelocationOriginalProposalUnchangedAndCurrentInputMustRemainInEditor": {  };
  "error.core.exchange.nativeResourceOrStyleCannotOccupyReservedDirectoryMarkerNameRetainOriginalPackageAndExplicitlyRenameResourceBeforeImporting": {  };
  "error.core.exchange.nativeMemberOutsideSelectedLibrary": {  };
  "error.core.exchange.nativeSelectionHasDuplicateMember": {  };
  "error.core.exchange.missingAnnotationRecords": {  };
  "error.core.exchange.onlyOriginalNativeImportMayAllocatePortableTagIdentities": {  };
  "error.core.exchange.tagImportLacksOriginalRegistryBasis": {  };
  "error.core.exchange.packageSPermanentSchemaIDsShapesDifferExplicitSchemaMappingRequiredBeforeImportingAuthorSources": {  };
  "error.core.exchange.packageDoesNotRetainExactSchemaRevisionBoundBySavedQueryExportActualBasisBeforeImporting": {  };
  "error.core.exchange.targetSchemaRequiresExplicitOriginalCoreAcceptanceBeforeImportingSavedQueries": {  };
  "error.core.exchange.manifestIdentityDoesNotMatchExactNativeRootMetadata": {  };
  "error.core.exchange.nativePackageHasDuplicateAnnotationIdentities": {  };
  "error.core.exchange.unsupportedNativeResourceManifest": {  };
  "error.core.exchange.nativeNodeResourceRegistrationExceedsCurrent64ResourceBound": {  };
  "error.core.exchange.resourceManifestDoesNotBelongToExactCanonicalSource": {  };
  "error.core.exchange.missingNativeResourceIdentity": {  };
  "error.core.exchange.missingNativeResourcePath": {  };
  "error.core.exchange.nativeManifestOmitsRegisteredResource": {  };
  "error.core.exchange.registeredNativeResourceBindingInconsistent": {  };
  "error.core.exchange.everyNativeResourceMustHaveOneExactOwnedManifestRegistration": {  };
  "error.core.exchange.reviewNativeImportLossesAndExplicitlyChooseAllowLosses": {  };
  "error.core.exchange.nativeTargetEscapedNewTree": {  };
  "error.core.exchange.nativeOutputsPlusRetainedOriginalExceedCoreOperationBudget": {  };
  "error.core.exportRead.openDocumentFirst": {  };
  "error.core.exportRead.sourceOutsideSelectedDependencyRoot": {  };
  "error.core.exportRead.exportDependencyScopeExceeds5000Entries": {  };
  "error.core.exportRead.exportDependenciesCannotTraverseReparsePoints": {  };
  "error.core.exportRead.exportInputTooLarge": {  };
  "error.core.exportRead.exportDependencyScopeExceeds64MiBChooseNarrowerRoot": {  };
  "error.core.exportRead.exportInputMembershipChanged": {  };
  "error.core.exportRead.exportDependencyChangedDuringCapture": {  };
  "error.core.exportRead.exportDependencyEscapedRoot": {  };
  "error.core.history.openNoteAgain": {  };
  "error.core.history.sourceHasNoAdmittedStableNoteIdentity": {  };
  "error.core.history.currentNoteObjectOrDeclarationNeedsIdentityRecoveryHistoryWasNotJoinedByName": {  };
  "error.core.history.originalLibraryAdmissionUnavailable": {  };
  "error.core.history.noteOutsideAdmittedLibrary": {  };
  "error.core.history.sourceNotAtCanonicalLivePlacement": {  };
  "error.core.history.noCommittedApplicationPlacementProvesExactObject": {  };
  "error.core.history.originalPlacementOrderingUnavailable": {  };
  "error.core.history.originalCommitWitnessInvalid": {  };
  "error.core.history.retainedPlanChanged": {  };
  "error.core.history.exactCommittedRevisionWitnessMissing": {  };
  "error.core.history.exactRetainedSourceOrIntegrityWitnessInvalid": {  };
  "error.core.history.committedAdmissionPlanChanged": {  };
  "error.core.history.exactCurrentSavedOperationEvidenceUnavailable": {  };
  "error.core.history.selectedRetainedVersionDoesNotBelongToNoteLatestWasNotSubstituted": {  };
  "error.core.history.currentFileExternalObservationOrExactSavedWitnessMissingReopenAndExplicitlyAcceptItBeforeComparingToCurrentSavedContent": {  };
  "error.core.history.protectedDraftBrowsingExceeds128RecordsOr16MiB": {  };
  "error.core.history.operationNotHistoryRestore": {  };
  "error.core.history.explicitlySelectedRestoreOwnerDiffers": {  };
  "error.core.history.originalCommittedRestorePlanUnavailableOrChanged": {  };
  "error.core.history.originalSaveReceiptMissing": {  };
  "error.core.history.currentRestoreOwnerUnavailableOrNoLongerQualified": {  };
  "error.core.history.restoredNoteObjectWasReplaced": {  };
  "error.core.history.originalRestoreInputImmutableOperationIdBelongsToDifferentRequest": {  };
  "error.core.history.originalRestoreMayHaveEffectsInspectOperationAndDoNotCreateAnotherSave": {  };
  "error.core.history.chooseRetainOrNoneExplicitly": {  };
  "error.core.history.sessionAndConfiguredOwnerPathDiffer": {  };
  "error.core.history.restoreNoteFromTrashBeforeReplacingContentWithHistoricalVersion": {  };
  "error.core.history.unsavedDraftExistsExplicitlyRetainItBeforeRestoring": {  };
  "error.core.hosted.installedSchemaWitnessUnavailable": {  };
  "error.core.hosted.nonNestedAuthenticatedActorScopeRequired": {  };
  "error.core.hosted.openSourceInCurrentActorSession": {  };
  "error.core.hosted.policyExceeds2MiB": {  };
  "error.core.hosted.authenticatedActorRequired": {  };
  "error.core.hosted.operationBelongsToFeatureOrDefinitionProposal": {  };
  "error.core.hosted.operationBelongsToDifferentActor": {  };
  "error.core.hosted.scopedSourceSaveReferencesDifferentOperationKind": {  };
  "error.core.hosted.operationResourceOrActorDiffers": {  };
  "error.core.hosted.missingSettledRecord": {  };
  "error.core.hosted.originalActorSaveDiffers": {  };
  "error.core.hosted.originalRequestWasDurablyCancelledUseExplicitlyNewProposal": {  };
  "error.core.hosted.operationAlreadyNamesDifferentProposal": {  };
  "error.core.hosted.definitionOwnerLibraryRequired": {  };
  "error.core.hosted.originalOperationRecordMissing": {  };
  "error.core.hosted.operationFieldOrResourceDiffers": {  };
  "error.core.hosted.missingOriginalOperation": {  };
  "error.core.hosted.originalFieldIntentDiffers": {  };
  "error.core.hosted.invalidFieldIntent": {  };
  "error.core.hosted.missingOriginalFieldOperation": {  };
  "error.core.hosted.missingSettledFieldOperation": {  };
  "error.core.hosted.atMost64ExplicitInputs": {  };
  "error.core.hosted.explicitInputsMustRelativeChildPaths": {  };
  "error.core.hosted.hostedSnapshotExceeds32MiB": {  };
  "error.core.hostedBackup.ownerBackupRecordExceedsBudget": {  };
  "error.core.hostedBackup.ownerBackupRequiresTrustedAdmittedLibraryScope": {  };
  "error.core.hostedBackup.unknownOriginalBackupState": {  };
  "error.core.hostedBackup.originalBackupNotCommitted": {  };
  "error.core.hostedBackup.exactOriginalBackupNotPrepared": {  };
  "error.core.hostedBackup.originalBackupArtifactExceedsBudget": {  };
  "error.core.hostedBackup.originalBackupMembersExceedTheirBudget": {  };
  "error.core.hostedContentImport.contentImportRequiresNativeOrBibliographyProducer": {  };
  "error.core.hostedContentImport.originalImportBirthEvidenceUnavailable": {  };
  "error.core.hostedContentImport.importMemberMetadataExceedsBudget": {  };
  "error.core.hostedContentImport.importSlotOutsideConfiguredRoot": {  };
  "error.core.hostedContentImport.importSlotMembersExceedTheirBudget": {  };
  "error.core.hostedContentImport.unrelatedObjectOccupiesFutureImportSlot": {  };
  "error.core.hostedContentImport.memberHasNoOriginalCommittedHostedImportProducer": {  };
  "error.core.hostedDefinition.originalDefinitionActorOwnerOrIntentDiffers": {  };
  "error.core.hostedDefinition.boundedResourceIdentityRequired": {  };
  "error.core.hostedDefinition.lowercaseSHA256AuthorIntentFingerprintRequired": {  };
  "error.core.hostedDefinition.definitionRecordExceedsByteBudget": {  };
  "error.core.hostedDefinition.atMost32DefinitionReservationsPerSourceSave": {  };
  "error.core.hostedDefinition.canonicalProposalUUIDRequired": {  };
  "error.core.hostedDefinition.definitionsRequireAdmittedCanonicalOwnerSource": {  };
  "error.core.hostedDefinition.initialDefinitionSchemaRoleOrLanguageDiffers": {  };
  "error.core.hostedDefinition.atMost128PendingDefinitionReservationsPerOwner": {  };
  "error.core.hostedDefinition.exactDraftPatchLacksQualifiedOwnerKeyBinding": {  };
  "error.core.hostedDefinition.definitionProposalExceedsDurableBudget": {  };
  "error.core.hostedDefinition.definitionEnumerationExceeds64MiB": {  };
  "error.core.hostedDefinition.pendingDefinitionEnumerationExceeds128Entries": {  };
  "error.core.hostedDefinition.originalDefinitionReservationUnavailable": {  };
  "error.core.hostedDefinition.definitionReservationWasDurablyCancelled": {  };
  "error.core.hostedDefinition.originalDefinitionSaveRequiresRecovery": {  };
  "error.core.hostedDefinition.qualifiedAfterimageMustRetainReservedDefinitionOwner": {  };
  "error.core.hostedDefinition.reservedCarrierUnavailable": {  };
  "error.core.hostedDefinition.firstAdmissionMustPreserveOriginalReservedSchemaBinding": {  };
  "error.core.hostedDefinition.openSourceAgainBeforeExplicitlyNewSave": {  };
  "error.core.hostedDefinition.originalDefinitionReservationWasCancelledBeforeSaving": {  };
  "error.core.hostedDefinition.definitionAdmissionDiffersFromOriginalSourceSave": {  };
  "error.core.hostedDefinition.originalOwnerAfterimageHasNoQualifiedReservedKey": {  };
  "error.core.hostedFeature.hostedReviewedFeaturesRequireSupportedAuthorOrStructureIntent": {  };
  "error.core.hostedFeature.originalReviewedActorResourceOrIntentDiffers": {  };
  "error.core.hostedFeature.outputClaimExceedsDurableReadBudget": {  };
  "error.core.hostedFeature.canonicalUUIDRequired": {  };
  "error.core.hostedFeature.outputRequestRecordExceedsBudget": {  };
  "error.core.hostedFeature.reviewedActorRecordExceedsBudget": {  };
  "error.core.hostedFeature.unknownOriginalFeatureOperationState": {  };
  "error.core.hostedFeature.onlyStructuralIntentsBindDestinationSlot": {  };
  "error.core.hostedFeature.liveStructuralOutputRequiresIndependentlyApprovedDestinationSlot": {  };
  "error.core.hostedFeature.hostedCopyAndTemplateRequireExplicitlyAuthorizedCompleteTreeWitness": {  };
  "error.core.hostedFeature.treeWitnessBelongsOnlyToCopyOrTemplate": {  };
  "error.core.hostedFeature.transferSourceCapabilitiesBelongOnlyToCopyOrTemplate": {  };
  "error.core.hostedFeature.wordOptionsOriginalsAndConversionLossesExceedBoundedActorImportBudget": {  };
  "error.core.hostedFeature.importPreviewMustObject": {  };
  "error.core.hostedFeature.hostedReviewedFeaturesRequireOneOfSupportedTypedIntents": {  };
  "error.core.hostedFeature.hostedReviewExceedsExplicitParticipantOrByteBudget": {  };
  "error.core.hostedFeature.lossBearingPreviewMustObject": {  };
  "error.core.hostedFeature.missingOriginalFeatureOperation": {  };
  "error.core.hostedFeature.prepareOriginalReviewedOperationFirst": {  };
  "error.core.hostedFeature.commitExactOriginalReviewedPlan": {  };
  "error.core.hostedFeature.explicitlyAcceptOriginalImportLossesBeforeCommit": {  };
  "error.core.hostedFeature.missingSettledFeatureOperation": {  };
  "error.core.hostedHistory.originalActorHistoryOperationOrOwnerDiffers": {  };
  "error.core.hostedHistory.serviceOwnedLowercaseSHA256IntentFingerprintRequired": {  };
  "error.core.hostedHistory.boundedConfiguredResourceRequired": {  };
  "error.core.hostedHistory.canonicalHistoryOperationUUIDRequired": {  };
  "error.core.hostedHistory.retainedHistoryRequestExceeds16MiB": {  };
  "error.core.hostedHistory.originalHistoryOperationUnavailable": {  };
  "error.core.hostedHistory.configuredObjectDiffersFromOriginalRestoreOwner": {  };
  "error.core.hostedHistory.originalRestoreHasNoSourceSavePlan": {  };
  "error.core.hostedHistory.originalRestoreNotCommitted": {  };
  "error.core.hostedHistory.historyRequestExceedsDurableBudget": {  };
  "error.core.hostedLibrary.actorLibraryHeaderExceedsBudget": {  };
  "error.core.hostedLibrary.truncatedActorMetadata": {  };
  "error.core.hostedLibrary.invalidActorMetadataHeader": {  };
  "error.core.hostedLibrary.invalidActorMetadataSeparator": {  };
  "error.core.hostedLibrary.invalidScopedActorMetadata": {  };
  "error.core.hostedLibrary.actorLibraryMetadataExceedsBudget": {  };
  "error.core.hostedLibrary.invalidOriginalActorLibraryBinding": {  };
  "error.core.hostedLibrary.actorRecordOutsidePrivateScope": {  };
  "error.core.hostedLibrary.invalidActorNamespace": {  };
  "error.core.hostedLibrary.unknownActorRecordNamespace": {  };
  "error.core.hostedLibrary.invalidOriginalOperationFilename": {  };
  "error.core.hostedLibrary.outputClaimExceedsReadBudget": {  };
  "error.core.hostedLibrary.outputScopeDiffersFromHeader": {  };
  "error.core.hostedLibrary.originalActorRecordCategoriesOrScopeDiffer": {  };
  "error.core.hostedLibrary.originalActorPlanBelongsToAnotherLibrary": {  };
  "error.core.hostedLibrary.legacyActorRecordHasNoOriginalPlan": {  };
  "error.core.hostedLibrary.legacyOriginalPlanDoesNotProveLibrary": {  };
  "error.core.hostedLibrary.actorNamespaceHashDiffersFromOriginalRecord": {  };
  "error.core.hostedLibrary.actorScopesCannotNested": {  };
  "error.core.hostedLibrary.existingLibraryControlsNotQualified": {  };
  "error.core.hostedLibrary.trustedActorLibraryDiffers": {  };
  "error.core.hostedLibrary.originalActorLibraryDiffers": {  };
  "error.core.hostedLibrary.actorOperationExceedsDurableReadBudget": {  };
  "error.core.hostedNavigation.navigationRequiresBoundedTypedInputAndAuthorPreview": {  };
  "error.core.hostedNavigation.missingOriginalNavigationOperation": {  };
  "error.core.hostedStructure.structuralSlotProducerAmbiguous": {  };
  "error.core.hostedStructure.slotHasNoExactCommittedStructuralProducer": {  };
  "error.core.hostedStructure.selectedTreeOutsidePhysicalRoot": {  };
  "error.core.hostedStructure.treeCapabilityExceeds5000Members": {  };
  "error.core.hostedStructure.selectedOwnerChangedDuringTreeCapture": {  };
  "error.core.hostedStructure.treeCapabilityBelongsToAnotherRoot": {  };
  "error.core.hostedStructure.authorizedTreeMemberDisappeared": {  };
  "error.core.hostedStructure.authorizedTreeMemberChanged": {  };
  "error.core.hostedStructure.authorizedTreeMembershipChanged": {  };
  "error.core.hostedStructure.competingCapturedCanonicalVersions": {  };
  "error.core.hostedStructure.capturedCanonicalSourceNotPhysicallyAdmitted": {  };
  "error.core.hostedStructure.capturedSourceDeclarationOrIdentityAmbiguous": {  };
  "error.core.hostedStructure.capturedSourceLacksExactCommittedPlacement": {  };
  "error.core.hostedStructure.capturedSourceBelongsOutsideRoot": {  };
  "error.core.hostedStructure.originalProducerBirthEvidenceUnavailable": {  };
  "error.core.hostedStructure.originalFeatureNotStructuralProducer": {  };
  "error.core.hostedStructure.originalStructuralOperationNotCommitted": {  };
  "error.core.hostedStructure.currentOwnerNotOriginalPhysicalReceiptObject": {  };
  "error.core.inventory.targetOutsideSelectedLibrary": {  };
  "error.core.inventory.rulesFileCannotCompletelyInterpretedCreateUnavailable": {  };
  "error.core.inventory.nodeCreationNotPermittedInsideIgnoredOrExplicitlyUnmanagedBoundaries": {  };
  "error.core.inventory.sourceOutsideLibrary": {  };
  "error.core.inventory.subtreeContainsIgnoredOrExplicitlyUnmanagedBoundary": {  };
  "error.core.journal.resolutionMetadataExceedsBoundedBudget": {  };
  "error.core.journal.originalResolutionMetadataInvalidPreserveItWithoutRetryingOperation": {  };
  "error.core.journal.resolutionIdentityActionOrRequestBindingInvalid": {  };
  "error.core.journal.journalPlanFilenameAndOriginalIdentityDiffer": {  };
  "error.core.journal.cancellationPlanUnsupported": {  };
  "error.core.journal.originalOperationWasCancelledBeforePreparation": {  };
  "error.core.journal.commitSequenceExhausted": {  };
  "error.core.journal.unregisteredAttemptCannotCarryAuthorRecoveryDecision": {  };
  "error.core.journal.unregisteredAttemptFenceCannotAlsoOwnAuthorPlan": {  };
  "error.core.journal.invalidJournalLeaf": {  };
  "error.core.journal.journalAliasOrPartialEvidenceRetained": {  };
  "error.core.journal.unregisteredAttemptHasInstallationOrUnknownRetainedEvidence": {  };
  "error.core.journal.unboundReservationPreservedForInspection": {  };
  "error.core.journal.reservationExceedsBoundedRetainedBudget": {  };
  "error.core.journal.reservationLibraryHeaderDiffers": {  };
  "error.core.journal.oneAttemptHasCompetingOriginalLibraryScopes": {  };
  "error.core.journal.journalFilenameInvalid": {  };
  "error.core.journal.onlyAttemptCancellationCanTerminateUnregisteredOperation": {  };
  "error.core.journal.fileObjectHasUnresolvedOperationPathAliasesDoNotBypassRecovery": {  };
  "error.core.journal.operationIdAlreadyBelongsToDifferentInput": {  };
  "error.core.journal.originalOperationRemainsRetainedInspectItRatherThanExecutingAgain": {  };
  "error.core.journal.noRetainedOperationHasID": {  };
  "error.core.journal.mVPOnlySupportsExplicitlyKeepingCurrentFilesMergeOrSaveRecoveredTextToNewFile": {  };
  "error.core.libraryCreation.rootPresetExceedsInputBudget": {  };
  "error.core.libraryCreation.unknownOrRepeatedRootQuerySelection": {  };
  "error.core.libraryCreation.cancelledAttemptBelongsToDifferentInput": {  };
  "error.core.libraryCreation.originalCreationAttemptDurablyCancelled": {  };
  "error.core.libraryCreation.originalCreationWasDurablyCanceledOrRetainedWithoutActivation": {  };
  "error.core.libraryCreation.inspectAndResolveOriginalCreationPlanNoSecondPlanWasCreated": {  };
  "error.core.libraryCreation.originalLibraryObjectOrConfigurationUnavailableNoRecreationWasAttempted": {  };
  "error.core.libraryCreation.libraryCreationRequiresAbsentDirectory": {  };
  "error.core.libraryCreation.creationRequestPathExceedsRetainedInputBudget": {  };
  "error.core.libraryCreation.rootNeedsCanonicalNoteFilename": {  };
  "error.core.libraryCreation.initialNativeStyleNeedsValidSyntaxAndOneUnambiguousLibraryStyleEntry": {  };
  "error.core.libraryCreation.creationTransactionMissing": {  };
  "error.core.libraryCreation.creationRequiresOriginalCreateOnlyTree": {  };
  "error.core.libraryCreation.creationPlanBindingDiffers": {  };
  "error.core.libraryCreation.originalCreationMembersUnavailableOrChangedNoParticipantWasWritten": {  };
  "error.core.libraryCreation.createdDirectoryLacksOriginalMember": {  };
  "error.core.libraryCreation.createdFileLacksOriginalMember": {  };
  "error.core.libraryCreation.unexpectedCreationOutput": {  };
  "error.core.libraryCreation.creationAfterimageChangedBeforeDecision": {  };
  "error.core.localOperation.reservationHasNoOriginalCommittedLibraryIdentity": {  };
  "error.core.localOperation.unknownPrePlanEvidenceCannotProveAbsenceOfAuthorEffects": {  };
  "error.core.localOperation.originalAttemptDurablyTerminatedNoEffectsWereRetried": {  };
  "error.core.localOperation.originalOperationNotFileSave": {  };
  "error.core.localOperation.committedFileSaveHasNoOriginalReceipt": {  };
  "error.core.localOperation.noCommittedOriginalFileSave": {  };
  "error.core.localOperation.originalLibraryAdmissionUnavailable": {  };
  "error.core.localOperation.originalSavedOwnerHasNoCurrentAdmittedLocation": {  };
  "error.core.localOperation.currentSavedOwnerDifferentPhysicalObject": {  };
  "error.core.localOperation.savedPathNowNamesAnotherPhysicalObject": {  };
  "error.core.localOperation.noOriginalTransactionRootRetained": {  };
  "error.core.operations.competingReadWitnessesForOneDependency": {  };
  "error.core.operations.selectExactLiveCanonicalNodeSource": {  };
  "error.core.operations.selectedObjectHasNoCommittedNodeAdmission": {  };
  "error.core.operations.currentDeclarationWorkspaceAndObjectAdmissionDiffer": {  };
  "error.core.operations.openedAndConfiguredOwnerPathsDiffer": {  };
  "error.core.operations.originalOpenedNodeAdmissionUnavailable": {  };
  "error.core.operations.currentObjectDiffersFromOriginalOpenedOwner": {  };
  "error.core.operations.originalSourceReservationCannotQualifiedToAttemptAndOwner": {  };
  "error.core.operations.operationNotOriginalSourceSave": {  };
  "error.core.operations.originalLifecycleMembershipNoLongerHasExactCapturedPhysicalObjects": {  };
  "error.core.operations.originalStrongOperationSAdmittedMembershipChangedNoReplayOrBarrierRelease": {  };
  "error.core.operations.recoveryNeedsOriginalTransaction": {  };
  "error.core.operations.recoveryMemberStampMissing": {  };
  "error.core.operations.birthMemberMissing": {  };
  "error.core.operations.proposedNewNodeNotOriginalMaterializedObject": {  };
  "error.core.operations.retainedBirthBindingDisagreesWithOriginalMaterializedObjects": {  };
  "error.core.operations.freshResourceMemberMissing": {  };
  "error.core.operations.resourceNotOriginalMaterializedObject": {  };
  "error.core.operations.resourceOwnerMissing": {  };
  "error.core.operations.retainedResourceBindingsDiffer": {  };
  "error.core.operations.materializedObjectRecordPathMismatch": {  };
  "error.core.operations.noFrozenOperationHasID": {  };
  "error.core.operations.noOriginalOperationHasID": {  };
  "error.core.operations.iDBelongsToLegacyOperation": {  };
  "error.core.operations.definitionsRequireCanonicalNodeSource": {  };
  "error.core.operations.definitionReservationAlreadyBelongsToDifferentSourceBasis": {  };
  "error.core.operations.missingOwner": {  };
  "error.core.operations.notCanonicalOwner": {  };
  "error.core.operations.ownerNotAdmitted": {  };
  "error.core.operations.ambiguousDefinitionReservation": {  };
  "error.core.operations.currentOwnerMissingDuplicatedOrUnqualified": {  };
  "error.core.operations.configuredOwnerHasNoParent": {  };
  "error.core.operations.exactConfiguredOwnerNotCurrentlyAdmitted": {  };
  "error.core.operations.noCommittedRetainedExactSourceRevisionHasIDLatestWasNotSubstituted": {  };
  "error.core.operations.noRetainedExactConfigRevisionHasID": {  };
  "error.core.operations.noDecisionWitnessForRevision": {  };
  "error.core.operations.retainedExactBytesUnavailable": {  };
  "error.core.operations.missingNodeParent": {  };
  "error.core.operations.retainedCanonicalSourceMissing": {  };
  "error.core.operations.retainedSourceHasNoOriginalAdmission": {  };
  "error.core.operations.missingOriginalSourceWitness": {  };
  "error.core.operations.retainedSourceChangedDuringCapture": {  };
  "error.core.operations.unsupportedResourceManifestVersion": {  };
  "error.core.operations.missingResourcesArray": {  };
  "error.core.operations.atMost64RegisteredResourcesPerSnapshot": {  };
  "error.core.operations.missingResourceID": {  };
  "error.core.operations.duplicateResourceID": {  };
  "error.core.operations.missingResourcePath": {  };
  "error.core.operations.resourceManifestChangedWhilePreparingExactCut": {  };
  "error.core.operations.registeredResourceFileAbsent": {  };
  "error.core.operations.operationIdBelongsToDifferentImportRequest": {  };
  "error.core.operations.missingResourceOwner": {  };
  "error.core.operations.existingLibraryControlsIncompleteOrLackTheirOriginalPrivateJournal": {  };
  "error.core.operations.snapshotBelongsOutsideLibrary": {  };
  "error.core.operations.originalSnapshotUnavailable": {  };
  "error.core.operations.atMost2048OriginalReadWitnessesPerBatch": {  };
  "error.core.operations.guardedDefinitionDependencyMustExist": {  };
  "error.core.operations.guardedReadDependenciesExceedTheirByteBudget": {  };
  "error.core.operations.mergedReadDependenciesExceed64FilesOr64MiB": {  };
  "error.core.operations.writerBelongsOutsideLibrary": {  };
  "error.core.operations.atMost2048OriginalReadWitnesses": {  };
  "error.core.operations.readWitnessBelongsOutsideLibrary": {  };
  "error.core.operations.guardedReadDependenciesExceed64MiB": {  };
  "error.core.operations.atMost64UniqueGuardedReadDependencies": {  };
  "error.core.operations.guardedWriterSOriginalParentChanged": {  };
  "error.core.operations.guardedReadDependencyChangedAfterValidation": {  };
  "error.core.operations.styleBasisUnavailable": {  };
  "error.core.operations.styleBasisBelongsToDifferentLibrary": {  };
  "error.core.operations.styleEnvironmentChangedAfterItWasFrozen": {  };
  "error.core.operations.originalStyleBasisUnavailable": {  };
  "error.core.operations.styleProfileSupportsExactLibraryStyleEntryFunctionOnly": {  };
  "error.core.operations.defaultStyleReferenceBelongsToDifferentWorkspace": {  };
  "error.core.operations.styleResourceBindingMissing": {  };
  "error.core.operations.selectedResourceNotBoundToExactStyleModule": {  };
  "error.core.operations.selectedModuleUnavailable": {  };
  "error.core.operations.styleOwnerSourceMissing": {  };
  "error.core.operations.styleOwnerSourceUnadmitted": {  };
  "error.core.operations.styleOwnerDeclarationDamaged": {  };
  "error.core.operations.selectedStyleResourceObjectHasNoCommittedCoreBirthBinding": {  };
  "error.core.operations.onlyCanonicalManagedSourceHasSourceRevision": {  };
  "error.core.operations.revisionReservationBelongsToDifferentSourceBasis": {  };
  "error.core.operations.readExactCoreSnapshotBeforePreparingUpdates": {  };
  "error.core.operations.snapshotObjectBytesOrParentChangedAfterReview": {  };
  "error.core.operations.previouslyCommittedRulesMissingNoDefaultOrImplicitReinstallationAvailable": {  };
  "error.core.operations.operationIdBelongsToDifferentConfigInput": {  };
  "error.core.operations.snapshotPathsMustUniqueAndInsideLibrary": {  };
  "error.core.operations.selectedSnapshotExceeds64MiBNoPartialSnapshotPublished": {  };
  "error.core.operations.committedTrashDirectoryWasReplaced": {  };
  "error.core.operations.admittedTrashScopeExceedsOriginalTransactionBudget": {  };
  "error.core.operations.admittedSetExceeds5000Nodes": {  };
  "error.core.operations.originalAdmittedCutExpired": {  };
  "error.core.operations.tagStructureDoesNotBelongToOriginalAdmittedCut": {  };
  "error.core.operations.chooseLiveOrTrashAdmittedScope": {  };
  "error.core.operations.compileInputChangedWhileAcquiringSharedCut": {  };
  "error.core.operations.selectedSourceBasisExpired": {  };
  "error.core.operations.selectedAdmittedSourceSchemaChangedBeforeCompileCut": {  };
  "error.core.operations.negativeSchemaBasisChanged": {  };
  "error.core.operations.compileInputMembershipChanged": {  };
  "error.core.operations.enabledDefaultStyleHasNoExactResourceSelector": {  };
  "error.core.operations.styleBelongsToAnotherWorkspace": {  };
  "error.core.operations.unsupportedExplicitStyleEntryFunction": {  };
  "error.core.operations.selectedStyleModuleUnavailable": {  };
  "error.core.operations.selectedStyleBindingUnavailable": {  };
  "error.core.operations.selectedStyleResourceBindingAmbiguous": {  };
  "error.core.operations.selectedStyleOwnerUnavailable": {  };
  "error.core.operations.selectedStyleNotAdmittedResourceObject": {  };
  "error.core.operations.selectedStyleOutsideSelectedLibrary": {  };
  "error.core.operations.compileInputOutsideSelectedLibrary": {  };
  "error.core.operations.operationIdBelongsToDifferentCanonicalAuthorIntent": {  };
  "error.core.operations.readFreshAdmittedSetSnapshotBeforePreparing": {  };
  "error.core.operations.strongActionRequiresCompleteAdmittedSetCut": {  };
  "error.core.operations.trashReadCutCannotAuthorizeNewGenericAuthorOperation": {  };
  "error.core.operations.operationIdBelongsToDifferentInput": {  };
  "error.core.operations.dependencyBasisUnavailable": {  };
  "error.core.operations.dependencyBelongsToAnotherLibrary": {  };
  "error.core.operations.admittedSetMembershipChangedBeforePlanning": {  };
  "error.core.operations.frozenCutBasisUnavailable": {  };
  "error.core.operations.libraryCreationRequiresDedicatedCreateOnlyPlanner": {  };
  "error.core.operations.replicaIntentsRequireTheirDedicatedGuardedPlanner": {  };
  "error.core.operations.nodeHasNoParent": {  };
  "error.core.operations.boundedUpdateRequiresBetween1And64Files": {  };
  "error.core.operations.oneOperationCannotWriteSamePathTwice": {  };
  "error.core.operations.fileExceeds64MiB": {  };
  "error.core.operations.exactCurrentBytesDifferFromSuppliedBase": {  };
  "error.core.operations.updatesRequireExactCoreSnapshotBaseIdIncludingCreateOnlyTargets": {  };
  "error.core.operations.copySourceDiffersFromOriginalAuthorizedTree": {  };
  "error.core.operations.transferSourcesRequireOriginalPresentBytes": {  };
  "error.core.operations.templateSourceHasNoNodeParent": {  };
  "error.core.operations.templatesRequireExactAdmittedCanonicalSource": {  };
  "error.core.operations.templateSourceDiffersFromOriginalAuthorizedTree": {  };
  "error.core.operations.templateOwnerUnadmitted": {  };
  "error.core.operations.backupDestinationMustOutsideLibraryAndPrivateDataDirectory": {  };
  "error.core.operations.completeBackupIncludingManifestAndDirectoriesExceeds64MiBOr5000Members": {  };
  "error.core.operations.originalBackupOutsideCompleteBoundedZIPDeliveryProfile": {  };
  "error.core.operations.readStyleAgainBeforePreparing": {  };
  "error.core.operations.styleBasisBelongsToAnotherLibrary": {  };
  "error.core.operations.styleModuleManifestOrSettingsChangedAfterReview": {  };
  "error.core.operations.workspaceSettingsMustObject": {  };
  "error.core.operations.unknownDefaultStyleSelectorCannotOverwritten": {  };
  "error.core.operations.resourceExceeds64MiB": {  };
  "error.core.operations.selectCanonicalAdmittedNodeSource": {  };
  "error.core.operations.resourceCannotReplaceNodeControlFile": {  };
  "error.core.operations.ownedResourceManifestExceeds2MiB": {  };
  "error.core.operations.resourceImportCreateOnly": {  };
  "error.core.operations.unsupportedResourceManifest": {  };
  "error.core.operations.atMost64RegisteredResourceDescriptors": {  };
  "error.core.operations.manifestAlreadyHasPath": {  };
  "error.core.operations.compoundMustOriginateFromOriginalSyncPlanner": {  };
  "error.core.operations.competingFrozenVersionsOrLocatorsForOnePhysicalDependency": {  };
  "error.core.operations.onePhysicalWriterHasMultipleDistinctRequestedSpellings": {  };
  "error.core.operations.prepareOperationFirst": {  };
  "error.core.operations.executeExactReviewedFrozenPlanID": {  };
  "error.core.operations.originalOperationMayHaveEffectsInspectItAndDoNotExecuteAgain": {  };
  "error.core.operations.anotherReplicaOfWorkspaceWasCommittedInPrivateState": {  };
  "error.core.operations.admittedSetMembershipChangedAfterReviewedStrongPlan": {  };
  "error.core.operations.admittedTrashMembershipChangedAfterReviewedOriginalPlan": {  };
  "error.core.operations.frozenWriteParentWasReplaced": {  };
  "error.core.operations.absentDependencySOriginalParentWasReplaced": {  };
  "error.core.operations.originalAbsentSourceConfigDependencyNowExists": {  };
  "error.core.operations.frozenSourceObjectOrBytesChangedPrepareNewOperation": {  };
  "error.core.operations.frozenDirectoryMembershipChangedOrBecameIncomplete": {  };
  "error.core.operations.relocationPrerequisiteChangedAfterReview": {  };
  "error.core.operations.originalRelocationClosureChanged": {  };
  "error.core.operations.trashParentClosureChanged": {  };
  "error.core.operations.sourceDirectoryOrTargetParentWasReplaced": {  };
  "error.core.operations.missingCanonicalPreimage": {  };
  "error.core.operations.canonicalSourceChangedAfterPreview": {  };
  "error.core.operations.nonUTF8TargetName": {  };
  "error.core.operations.canonicalObjectBindingChangedDuringRename": {  };
  "error.core.operations.missingCompoundParticipant": {  };
  "error.core.operations.compoundAfterimageVerificationFailed": {  };
  "error.core.operations.existingTreeCreationRequiresOriginalSyncWorkspace": {  };
  "error.core.operations.missingPlannedParentDirectory": {  };
  "error.core.operations.plannedFileEscapedTarget": {  };
  "error.core.operations.missingPlannedFileParent": {  };
  "error.core.operations.freshResourceLacksReviewedOwner": {  };
  "error.core.operations.missingConfigPreimage": {  };
  "error.core.operations.libraryNeedsOriginalCommittedPrivateIdentityJournal": {  };
  "error.core.operations.targetOutsideLiveManagedLibrary": {  };
  "error.core.operations.nodeOutsideLibrary": {  };
  "error.core.operations.canonicalSourceMissing": {  };
  "error.core.operations.sourceObjectHasNoCommittedAdmission": {  };
  "error.core.operations.canonicalSourceDeclarationAndAdmissionDiffer": {  };
  "error.core.operations.noCommittedRecordBindsTrashDirectory": {  };
  "error.core.operations.originalAdmittedNodeObjectWasReplaced": {  };
  "error.core.operations.nodeDeclarationOrWorkspaceChanged": {  };
  "error.core.operations.originalCommittedTrashDirectoryWasReplaced": {  };
  "error.core.operations.canonicalObjectChangedDuringPlanning": {  };
  "error.core.operations.placementMemberEvidenceExceedsBoundedOperationBudget": {  };
  "error.core.operations.updatesRequireLiveFilesInsideLibrary": {  };
  "error.core.operations.sourceUpdateMustPreserveAdmittedNodeID": {  };
  "error.core.operations.resourceUpdatesRequireExistingOwnedResourceManifest": {  };
  "error.core.operations.fileNotRegisteredAsNodeOwnedResource": {  };
  "error.core.operations.dependencyResourceMissing": {  };
  "error.core.operations.updateFilesMayOnlyFreezeUnchangedAdmittedResourceDependency": {  };
  "error.core.operations.copyRequiresCompleteBoundedInventoryObservation": {  };
  "error.core.operations.copySubtreeHasUnadmittedDuplicateOrDamagedNode": {  };
  "error.core.operations.originalAuthorizedTransferSourceAbsent": {  };
  "error.core.operations.linkTargetDisappeared": {  };
  "error.core.operations.authoredDefinitionKeyHasNoCommittedCoreAllocationFact": {  };
  "error.core.operations.resourceManifestNotInsideCopiedAdmittedNode": {  };
  "error.core.operations.unsupportedResourceManifestFormat": {  };
  "error.core.operations.copySnapshotOmitsRegisteredResource": {  };
  "error.core.operations.manifestUUIDAloneDoesNotEstablishResourceIdentity": {  };
  "error.core.operations.duplicateResourceIDsInCopySnapshot": {  };
  "error.core.operations.duplicateAnnotationIDsInCopySnapshot": {  };
  "error.core.operations.invalidPreservedSourceURL": {  };
  "error.core.operations.resourcesRequireCanonicalRelativeFilePath": {  };
  "error.core.operations.canonicalNodeSourceCannotRegisteredAsResource": {  };
  "error.core.operations.cannotFormCanonicalLocalFileURL": {  };
  "error.core.operations.copyMemberEscapedSelectedSource": {  };
  "error.core.operations.sameHandleBlobReadbackDiffersOriginalOperationRetained": {  };
  "error.core.operations.nodeNameMustUTF8": {  };
  "error.core.operations.destinationNotOriginalMovingParticipant": {  };
  "error.core.operations.createOnlyTargetOccupiedNoOverwriteAllowed": {  };
  "error.core.operations.directoryOutsideRelocation": {  };
  "error.core.operations.newlyCreatedRelocationParticipantMissing": {  };
  "error.core.operations.movedDirectoryMembershipOrIdentityDiffersFromFrozenTree": {  };
  "error.core.operations.placementOnlyMemberObjectOrParentChangedSourceBytesNotMovePrecondition": {  };
  "error.core.operations.renamedCanonicalFilenameAlreadyOccupied": {  };
  "error.core.operations.incomingCreatedParticipantAlreadyOccupied": {  };
  "error.core.operations.fileOutsideRelocation": {  };
  "error.core.operations.movedFileNoLongerMatchesFrozenIdentityAndBytes": {  };
  "error.core.operations.snapshotExceeds5000DirectoriesNoPartialSuccess": {  };
  "error.core.operations.directoryExceedsSnapshotEntryBudget": {  };
  "error.core.operations.snapshotMemberReparseOfflineOrCloudPlaceholder": {  };
  "error.core.operations.capturedAndQueuedSnapshotDirectoriesExceed5000": {  };
  "error.core.operations.snapshotFileDisappeared": {  };
  "error.core.operations.snapshotExceeds64MiBOr5000FilesNoPartialSuccess": {  };
  "error.core.operations.exactMetadataCallUnavailable": {  };
  "error.core.operations.exactMetadataDictionaryUnavailable": {  };
  "error.core.operations.exactDictionarySpanUnavailable": {  };
  "error.core.operations.newMetadataIdDidNotReparse": {  };
  "error.core.operations.computedTemplateIdentityCannotRewrittenSafely": {  };
  "error.core.operations.rewrittenDeclarationNotOneExactNewIdentity": {  };
  "error.core.operations.unknownOrAmbiguousTemplateIdentityPreservedAndCannotInitialized": {  };
  "error.core.profileIdentity.profileHasNoQualifiedParent": {  };
  "error.core.queryScope.scopeReferenceAndAdmittedWorkspaceDiffer": {  };
  "error.core.queryScope.scopeOutsideSelectedPhysicalRoot": {  };
  "error.core.queryScope.ambiguousAdmittedScopePlacement": {  };
  "error.core.queryScope.noOriginalNodePlacementProvesSelectedScope": {  };
  "error.core.queryScope.admittedDirectoryMarkerRequired": {  };
  "error.core.queryScope.directoryMarkerAndExpectedPhysicalObjectDiffer": {  };
  "error.core.queryScope.noCommittedDirectoryPlacementProvesExactObject": {  };
  "error.core.queryScope.nodeReferenceBelongsToAnotherWorkspace": {  };
  "error.core.queryScope.selectedSourceHasNoOriginalPhysicalAdmission": {  };
  "error.core.queryScope.currentOwnerDeclarationAndOriginalAdmissionDiffer": {  };
  "error.core.queryScope.sourceOutsideSelectedPhysicalRoot": {  };
  "error.core.queryScope.noCommittedNodePlacementProvesExactObject": {  };
  "error.core.queryScope.scopeWitnessBelongsToAnotherRoot": {  };
  "error.core.queryScope.selectedScopeObjectChanged": {  };
  "error.core.queryScope.nodeWitnessBelongsToAnotherRoot": {  };
  "error.core.queryScope.selectedSourceObjectChanged": {  };
  "error.core.queryScope.previouslyCommittedLibraryRulesMissingAbsenceNotLegacyDefault": {  };
  "error.core.queryScope.chooseLiveOrTrashExplicitly": {  };
  "error.core.queryScope.selectedPhysicalObjectOutsideLibrary": {  };
  "error.core.queryScope.selectedObjectInAnotherLifecycle": {  };
  "error.core.queryScope.selectExactRetainedTrashTreeNotTrashContainer": {  };
  "error.core.queryScope.trashTreeLacksOriginalCommittedPhysicalPlacement": {  };
  "error.core.recognition.originalResourceAllocationMissing": {  };
  "error.core.recognition.provenanceResourceMissing": {  };
  "error.core.resource.selectedResourceMissing": {  };
  "error.core.resource.selectedResourceRefBelongsToAnotherWorkspace": {  };
  "error.core.resource.resourceOwnerSActualDirectoryChanged": {  };
  "error.core.resource.unsupportedOwnedResourceManifest": {  };
  "error.core.resource.selectedResourceRefNotRegisteredByOwner": {  };
  "error.core.resource.selectedResourceHasAmbiguousRegistration": {  };
  "error.core.resource.selectedResourceHasNoExactRelativeLocator": {  };
  "error.core.resource.configuredResourceLocatorDiffersFromSelectedRegistration": {  };
  "error.core.resource.missingInputRequiresCurrentlyAcceptedExactRegistration": {  };
  "error.core.resource.missingInputHasNoOriginalCommittedOwnerBoundResourceBirth": {  };
  "error.core.resource.actualResourceOutsideQualifiedOwnerDirectory": {  };
  "error.core.resource.actualResourceDoesNotOccupyRegisteredLocator": {  };
  "error.core.resource.resourceObjectHasNoOriginalOwnerBoundCoreBirth": {  };
  "error.core.resource.exactOriginalResourceVersionNoLongerCurrentNoLatestOrHistoricalFallbackWasUsed": {  };
  "error.core.resource.missingResourceEvidenceBelongsToAnotherConfiguredRoot": {  };
  "error.core.resource.originalRegistrationRevisionQualificationChanged": {  };
  "error.core.resource.resourceEvidenceBelongsToAnotherConfiguredRoot": {  };
  "error.core.resource.originalResourceRevisionQualificationChanged": {  };
  "error.core.resourceCollection.originalImportedSourceAdmissionAmbiguous": {  };
  "error.core.resourceCollection.exactSlotHasNoCommittedOriginalDOCXSourceProducer": {  };
  "error.core.resourceCollection.originalResourceOwnerUnavailable": {  };
  "error.core.resourceCollection.selectedResourceOwnerChanged": {  };
  "error.core.resourceCollection.collectionMembershipRequiresCurrentlyAcceptedExactManifest": {  };
  "error.core.resourceCollection.originalCollectionPlacementOrderingUnavailable": {  };
  "error.core.resourceCollection.originalCollectionPlacementEvidenceUnavailable": {  };
  "error.core.resourceCollection.originalCommittedResourceManifestMissingItCannotReinitialized": {  };
  "error.core.resourceCollection.originalImportOwnerEvidenceUnavailable": {  };
  "error.core.resourceCollection.originalImportOwnerAdmissionUnavailable": {  };
  "error.core.resourceCollection.collectionEvidenceBelongsToAnotherConfiguredRoot": {  };
  "error.core.resourceCollection.originalCollectionRevisionQualificationChanged": {  };
  "error.core.resourceCollection.uninitializedCollectionCannotSupplyGuardedPositivePlanDependency": {  };
  "error.core.sync.manifestExceeds4MiB": {  };
  "error.core.sync.unsupportedOrOversizedManifest": {  };
  "error.core.sync.duplicateObjectRevisionOrInvalidPredecessorSet": {  };
  "error.core.sync.everyPortableFileRequiresExactDistinctContentRevision": {  };
  "error.core.sync.placementParentMustTypedNodeOrDirectory": {  };
  "error.core.sync.contentStateMustRetainExactBoundedFiles": {  };
  "error.core.sync.caseCollidingFileNames": {  };
  "error.core.sync.configurationMustHaveExactContentRole": {  };
  "error.core.sync.invalidDependencyCut": {  };
  "error.core.sync.blobDigestMismatchOrSizeLimit": {  };
  "error.core.sync.blobCollision": {  };
  "error.core.sync.replicaContentBudgetExceeded": {  };
  "error.core.sync.wrongWorkspaceOrManifestDigest": {  };
  "error.core.sync.manifestCollision": {  };
  "error.core.sync.replicaHistoryBudgetExceeded": {  };
  "error.core.sync.replicaMetadataContentBudgetExceeded": {  };
  "error.core.sync.replicaOperationAlreadyHasAnotherExactManifest": {  };
  "error.core.sync.unknownManifest": {  };
  "error.core.sync.selectBoundedNonemptySetOfContentObjects": {  };
  "error.core.sync.selectedObjectHasNoAdmittedContent": {  };
  "error.core.sync.cutIncludesUnadmittedHistory": {  };
  "error.core.sync.manifestNotAdmitted": {  };
  "error.core.sync.unrelatedGenesisForWorkspace": {  };
  "error.core.sync.predecessorsDoNotMatchCompleteParentCutOrRevisionWasReused": {  };
  "error.core.sync.cannotRetireObjectWasNeverBorn": {  };
  "error.core.sync.portableFileRevisionWasReusedForOtherBytesOrOwner": {  };
  "error.core.sync.dependencyDoesNotMatchParentCut": {  };
  "error.core.sync.expectedCanonicalUUID": {  };
  "error.core.sync.expectedSHA256Digest": {  };
  "error.core.sync.unsafePortablePathComponent": {  };
  "error.core.sync.portablePathTooLong": {  };
  "error.core.sync.runtimeControlFileNotPortableContent": {  };
  "error.core.transactionRecovery.chooseActionPermittedByInspectedOriginalPlan": {  };
  "error.core.transactionRecovery.keepingCurrentPermittedOnlyWhenAllOriginalMembersCoherentlyAtTheirVerifiedBeforeState": {  };
  "error.core.transactionRecovery.originalPlanHasUnavailableChangedOrIncoherentMembersPreserveCurrentAndOriginalBeforeAfterImagesForExplicitRepair": {  };
  "error.core.transactionRecovery.replicaSetupBindingUnavailable": {  };
  "error.core.transactionRecovery.originalCommittedWorkspaceBindingUnavailable": {  };
  "error.core.transactionRecovery.originalWorkspaceIdentityChanged": {  };
  "error.core.transactionRecovery.frozenChangeLacksRecoveryMember": {  };
  "error.core.transactionRecovery.recoveryWriteHasNoExactAfterImage": {  };
  "error.core.transactionRecovery.afterVerificationChangedBeforeOriginalDecision": {  };
  "error.core.transactionRecovery.frozenWriteTargetLacksParent": {  };
  "error.core.transactionRecovery.missingRelocationCanonicalPreimage": {  };
  "error.core.transactionRecovery.placementMemberParentChanged": {  };
  "error.core.transactionRecovery.placementMemberObjectChanged": {  };
  "error.core.transactionRecovery.directoryOutsideOriginalMove": {  };
  "error.core.exchange.previouslyCommittedLibraryRulesMissing": {  };
  "error.core.exchange.admittedNodeHasNoUniqueCurrentPhysicalMember": {  };
  "error.core.exchange.admittedNodeLacksExactOriginalPlacement": {  };
  "error.core.exchange.admittedLiveMemberChangedDuringCapture": {  };
  "error.core.exchange.atMost64RegisteredResourcesPerOwner": {  };
  "error.core.exchange.resourceInsideOmittedInternalSubtree": {  };
  "error.core.exchange.resourceLacksExactPhysicalAdmission": {  };
  "error.core.exchange.nativeExportWitnessBelongsToAnotherRoot": {  };
  "error.core.exchange.competingAdmittedNodeIdentities": {  };
  "error.core.exchange.nativeExportExceeds5000AdmittedNodes": {  };
  "error.core.exchange.nativeExportMembershipEnumerationIncomplete": {  };
  "error.core.exchange.nativeMembershipIncludesReparseOfflineOrPlaceholderObject": {  };
  "error.core.exchange.nativeExportNamespaceExceeds5000Members": {  };
  "error.core.exchange.nativeInputDiffersFromOriginalNamespaceObservation": {  };
  "error.core.exchange.trashMemberOutsideRoot": {  };
  "error.core.exchange.trashTreeNotInCapturedMembership": {  };
  "error.core.exchange.trashMemberHasNoOriginalPhysicalTreePlacement": {  };
  "error.core.exchange.nativeExportParentRootObjectChanged": {  };
  "error.core.exchange.nativeExportOmittedSubtreeObjectChanged": {  };
  "error.core.exchange.nativeExportInputParentChanged": {  };
  "error.core.exchange.nativeExportInputObjectOrBytesChanged": {  };
  "error.core.exchange.nativeExportAbsentInputBecamePresent": {  };
  "error.core.exchange.nativeExportWorkspaceOrAdmittedMembershipChanged": {  };
  "error.core.exchange.nativeResourceAdmissionChanged": {  };
  "error.core.exchange.nativeExportObservedMembershipChanged": {  };
  "error.core.exchange.nativeExportObservedFileIdentityOrMetadataChanged": {  };
  "error.core.exchange.nativeMemberOutsideRoot": {  };
  "error.core.exchange.nativeExportSelectedRetainedInputsExceed5000FilesOr64MiB": {  };
  "error.core.exchange.nativeExportNamespaceMetadataExceeds64MiB": {  };
  "error.core.exchange.nativeExportSelectedInputExceedsRetainedByteBudget": {  };
  "error.core.exchange.enabledStyleHasNoExactResourceInWorkspace": {  };
  "error.core.exchange.unsupportedStyleEntryFunction": {  };
  "error.core.exchange.selectedStyleNotAdmittedLiveStyleResource": {  };
  "error.core.operations.compoundRequiresBoundedIndependentOriginalPlacements": {  };
  "error.core.operations.compoundFileAndDirectoryShareFinalNamespaceSlot": {  };
  "error.core.operations.createOnlyDirectoryOverlapsOriginalFinalNamespaceSlot": {  };
  "error.core.operations.compoundFinalNamespaceSlotsCollideOrFileUsedAsDirectory": {  };
  "error.core.operations.createdTargetParentNotInOriginalPlan": {  };
  "error.core.operations.createdDirectoryMembershipExceedsBoundedProof": {  };
  "error.core.operations.createdDirectoryHasUnplannedMember": {  };
  "error.core.operations.canonicalNamespaceNotOriginalBeforeIntermediateState": {  };
  "error.core.operations.originalMovingRootMissingReplacedOrOtherLocationOccupied": {  };
  "error.core.operations.originalCompoundDirectoryIdentityOrCapturedMemberChanged": {  };
  "error.core.operations.originalParkingParentEvidenceMissing": {  };
  "error.core.operations.compoundOriginalDirectoryOrParentIdentityChanged": {  };
  "error.core.operations.originalParkingParentWasReplaced": {  };
  "error.core.operations.retiredMemberAttributesChanged": {  };
  "error.core.operations.compoundMemberNoLongerHasOriginalStampAndBytes": {  };
  "error.core.operations.placementMemberLacksSameOriginalCapturedFile": {  };
  "error.core.operations.compoundOriginalPlacementMemberOrParentChanged": {  };
  "error.core.operations.originalFinalParentChangedBeforePlacement": {  };
  "error.core.operations.originalFinalDirectoryNameInvalid": {  };
  "error.core.operations.finalSourceCanonicalInputMissing": {  };
  "error.core.operations.compoundCanonicalBeforeImageMissing": {  };
  "error.core.operations.originalCanonicalInputChangedBeforeNamespaceStep": {  };
  "error.core.operations.renamedCanonicalFilenameOccupied": {  };
  "error.core.operations.compoundCreateOnlyParticipantOccupied": {  };
  "error.core.operations.originalCompoundTransactionMissing": {  };
  "error.core.operations.originalUnfinishedWriterOverlapsCompoundNamespaceInspectRetainedOperationBeforeAnyEffect": {  };
  "error.core.operations.createdDirectoryNotOriginalMaterializedObject": {  };
  "error.core.operations.originalCreatedDirectoryDisappeared": {  };
  "error.core.operations.createdDirectoryChangedAcrossOriginalNamespaceStep": {  };
  "error.core.operations.compoundNamespaceTargetsOverlapUnderWindowsOrdinalNameComparison": {  };
  "error.core.operations.compoundExternalWriteParentChanged": {  };
  "error.core.operations.compoundAbsentDependencyParentChanged": {  };
  "error.core.operations.compoundExternalDependencyChanged": {  };
  "error.core.operations.createOnlyDirectoryOccupied": {  };
  "error.core.operations.retirementLacksOriginalGuardedFile": {  };
  "error.core.operations.compoundMappedParticipantMissing": {  };
  "error.core.operations.compoundAfterImageVerificationFailed": {  };
  "error.core.operations.createOnlyDirectoryLostExactOriginalMaterialization": {  };
  "error.core.operations.compoundFileNeitherOriginalBeforeNorExactAfterObject": {  };
  "error.core.operations.originalCompoundMemberParentChanged": {  };
  "error.core.operations.compoundPlacementMemberLacksOriginalPhysicalInput": {  };
  "error.core.operations.originalCreatedCompoundObjectDisappeared": {  };
  "error.core.operations.compoundCreateOnlyOutputNotOriginalMaterializedBeforeAfterObject": {  };
  "error.core.operations.originalCompoundNamespaceProofUnavailable": {  };
  "error.core.operations.compoundOriginalFileChangedDuringNamespaceContinuation": {  };
  "error.core.operations.originalNamespaceProofMissing": {  };
  "error.core.operations.originalNamespaceIncomplete": {  };
  "error.core.operations.originalRetiredFileProofMissing": {  };
  "error.core.operations.createOnlyOutputSOriginalPlacementIncomplete": {  };
  "error.core.operations.interruptedOriginalCompoundOperation": {  };
  "error.core.operations.compoundParkingMustCoverCompleteParticipantSet": {  };
  "error.core.operations.parkingNotOriginalOperationSFrozenSiblingSlot": {  };
  "error.core.operations.parkingOverlapsOriginalOrFinalParticipant": {  };
  "error.core.operations.parkingOverlapsOriginalReadOrContentSlot": {  };
  "error.core.operations.parkingOverlapsCreateOnlyDirectory": {  };
  "error.core.operations.originalMovingDirectoryMissing": {  };
  "error.core.operations.originalMovingDirectoryOccupiesAmbiguousSlots": {  };
  "error.core.operations.originalDirectoryOutsideOwnFrozenPositions": {  };
  "error.core.operations.originalCanonicalFileMissingOrReplaced": {  };
  "error.core.operations.originalCanonicalLeafOutsideExactFrozenPhase": {  };
  "error.core.operations.originalCompoundNamespaceSlotHasForeignDirectory": {  };
  "error.core.operations.preservationDirectoryLacksOriginalAncestor": {  };
  "error.core.operations.compoundMetadataMembersExceed5000": {  };
  "error.core.operations.newlyAdmittedMemberChangedOriginalMovingTree": {  };
  "error.core.operations.extraCompanionReparseOfflineOrCloudPlaceholder": {  };
  "error.core.operations.retirementLacksOriginalCapturedFile": {  };
  "error.core.operations.retirementDiffersFromExactOriginalPlan": {  };
  "error.core.operations.tooManyRetiredMembers": {  };
  "error.core.operations.retiredMemberChangedOriginalIdentityMetadataOrBytes": {  };
  "error.core.operations.retiredMemberOriginalParentChanged": {  };
  "error.core.operations.retirementPreservationParentLacksOriginalMaterialization": {  };
  "error.core.operations.retiredMemberMissingOrOccupiesBothOriginalAndPreservationSlots": {  };
  "error.core.operations.retirementPreservationParentChanged": {  };
  "error.core.operations.originalRetiredMemberOutsideFrozenPreservationSlot": {  };
  "error.core.operations.useSafeDirectoryBasenameOutsideReservedLibraryControls": {  };
  "error.core.operations.workspaceRootCannotRelocated": {  };
  "error.core.operations.relocationRequiresOriginalAdmittedNonNodeDirectory": {  };
  "error.core.operations.directoryHasNoQualifiedReference": {  };
  "error.core.operations.admittedDirectoryMarkerMissing": {  };
  "error.core.operations.directoryIdentityBindingChanged": {  };
  "error.core.operations.targetDirectoryNeedsUTF8Basename": {  };
  "error.core.operations.admittedDirectoryChangedDuringPlanning": {  };
  "error.core.operations.originalDirectoryMarkerChangedDuringPlanning": {  };
  "error.core.operations.originalReservationLibraryIdentityDiffersFromBackup": {  };
  "error.core.operations.legacyBackupHasNoCompletePrivateRoutingWitness": {  };
  "error.core.operations.originalPrivateRecoveryMembershipOrRoutingChanged": {  };
  "error.core.operations.completeLibraryBackupExceeds64MiBOr5000Members": {  };
  "error.core.operations.originalPrivateEvidenceCannotScopedCompletelyWithoutReadingAnotherLibrary": {  };
  "error.core.operations.captureOriginalLibraryIdentityDiffers": {  };
  "error.core.operations.privateRecordSOriginalLibraryIdentityDiffers": {  };
  "error.core.operations.cloneTrashHasDifferentOriginalWorkspace": {  };
  "error.core.operations.cloneTrashRequiresOriginalCreateTree": {  };
  "error.core.operations.cloneTrashEscapedOriginalReceiver": {  };
  "error.core.operations.cloneTrashLacksPlacedContentRole": {  };
  "error.core.operations.cloneTrashLacksExactOriginalOutput": {  };
  "error.core.operations.cloneTrashDiffersFromOriginalRoleAndFileRevision": {  };
  "error.core.operations.cloneTrashLacksOriginalMaterializedDirectory": {  };
  "error.core.operations.cloneTrashLacksOriginalMaterializedFile": {  };
  "error.core.operations.cloneTrashNodeLacksExactOriginalBirth": {  };
  "error.core.operations.cloneTrashDirectoryMarkerDiffersFromExactRole": {  };
  "error.core.operations.originalCommittedOperationHasNoMatchingRetainedNodeRoot": {  };
  "error.core.operations.selectExactNodeIdentityFromOperationSRetainedTrashRoots": {  };
  "error.core.operations.retainedCanonicalSourceNotOriginalAdmittedObject": {  };
  "error.core.operations.originalTrashPlansDisagreeOnRetainedPhysicalTree": {  };
  "error.core.operations.originalTrashRootsExceedBoundedOperationScope": {  };
  "error.core.sync.selectFiniteNonemptyInstalledObjectCut": {  };
  "error.core.sync.selectedObjectNotInstalledInReplica": {  };
  "error.core.sync.adoptionCutExceeds5000Files": {  };
  "error.core.sync.adoptionCutExceeds64MiB": {  };
  "error.core.sync.selectedInstalledLeafWasPhysicallyReplaced": {  };
  "error.core.sync.selectedInstalledObjectsHaveNoObservedExternalChange": {  };
  "error.core.sync.originalOperationNamesDifferentObservedContent": {  };
  "error.core.sync.adoptionRequiresFiniteNonemptyObservedCut": {  };
  "error.core.sync.adoptOnlyExactCurrentBytesWithTheirOriginalObservedSnapshotBasis": {  };
  "error.core.sync.selectedInstalledObjectUnavailable": {  };
  "error.core.sync.reviewEachExactInstalledObjectVersionOnceBeforeAdopting": {  };
  "error.core.sync.onlyLeafAlreadyBelongingToSelectedInstalledObjectCanAdopted": {  };
  "error.core.sync.onlyOriginallyInstalledMemberInExplicitCutCanObservedAsRemoved": {  };
  "error.core.sync.includeInstalledPlacementParentInReviewedAdoptionCut": {  };
  "error.core.sync.completeAdoptionMemberCutExceeds5000Slots": {  };
  "error.core.sync.removedMemberObservationRequiresOriginalNegativeSnapshot": {  };
  "error.core.sync.missingInstalledMemberMustHaveExplicitOriginalRemovedMembersObservation": {  };
  "error.core.sync.completeAdoptionInputCutExceeds64MiB5000Files": {  };
  "error.core.sync.observedAdoptionBytesChangedAfterReview": {  };
  "error.core.sync.unselectedObjectMemberDiffersFromInstalledVersion": {  };
  "error.core.sync.installedLeafNoLongerHasRetainedOriginalPhysicalBinding": {  };
  "error.core.sync.adoptedResourceNotOriginalOwnerBoundPhysicalObject": {  };
  "error.core.sync.adoptedDirectoryLacksOriginalPhysicalAdmission": {  };
  "error.core.sync.adoptionProofExceedsCompleteInputBudget": {  };
  "error.core.sync.onlyOriginalRegisteredResourceRemovedFromExactObservedOwnerManifestCanAdoptedAsAbsent": {  };
  "error.core.sync.removedResourceLacksOriginalOwnerBoundPhysicalAdmission": {  };
  "error.core.sync.removedResourceSCanonicalOwnerWasReplaced": {  };
  "error.core.sync.removedResourceSOriginalManifestWasReplaced": {  };
  "error.core.sync.installedRevisionHasAmbiguousPhysicalEvidence": {  };
  "error.core.sync.initialReplicaPhysicalEvidenceAmbiguous": {  };
  "error.core.sync.legacyInstalledLeafHasNoRetainedOriginalPhysicalEvidenceCurrentPathsCannotReconstructIt": {  };
  "error.core.sync.includeInstalledSchemaInReviewedAdoptionCut": {  };
  "error.core.sync.includeInstalledRulesInReviewedAdoptionCut": {  };
  "error.core.sync.previouslyCommittedRulesUnavailable": {  };
  "error.core.sync.observedAuthorDeclarationNotValidUnderReviewedSchema": {  };
  "error.core.sync.observedTypedReferenceClosureIncomplete": {  };
  "error.core.sync.typedReferenceRequiresExplicitQualifiedDependencyInWorkspace": {  };
  "error.core.sync.includeEveryActualTypedTargetInExactReviewedAdoptionCut": {  };
  "error.core.sync.actualConfigurationOutsideInstalledCutMustExplicitlyHandledBeforeAdoptingSource": {  };
  "error.core.sync.cancelExactOriginalSyncProposal": {  };
  "error.core.sync.replicaOperationAlreadyNamesDifferentInput": {  };
  "error.core.sync.hydrateSelectedIncompleteTransactionBeforeApplyingContent": {  };
  "error.core.sync.reviewExactCurrentConflictBranchesBeforeResolving": {  };
  "error.core.sync.reviewedConflictHasChangedSemanticDependenciesUseExplicitTypedRevalidationDecision": {  };
  "error.core.sync.selectedTransactionHasUnresolvedConcurrentVersions": {  };
  "error.core.sync.incomingVersionRequiresRevalidationAgainstChangedSemanticDependencies": {  };
  "error.core.sync.mergeContentExceedsBoundedOperationBudget": {  };
  "error.core.sync.changedOrNewRetiredObjectRequiresOriginalGuardedStructureApplication": {  };
  "error.core.sync.placementRetirementAndFileRemovalRequireGuardedStructureApplication": {  };
  "error.core.sync.actualLocalContentDiffersFromInstalledReplicaBasePreserveAndExplicitlyAdoptItFirst": {  };
  "error.core.sync.incomingApplicationExceeds64MiB5000FileTransactionBudget": {  };
  "error.core.sync.selectedObjectsAlreadyHaveTheseInstalledVersions": {  };
  "error.core.sync.localCommitChangedReviewedReplicaBasis": {  };
  "error.core.sync.receivedVersionsChangedAfterReviewRetainOriginalProposalAndReviewAgain": {  };
  "error.core.sync.combinedStructureContentChangesRequireOneCompleteGuardedPlanReceivedVersionsRetained": {  };
  "error.core.sync.tooManyCompoundCreateOnlyDirectories": {  };
  "error.core.sync.compoundByteBudgetOverflow": {  };
  "error.core.sync.compoundFileBudgetOverflow": {  };
  "error.core.sync.compoundProofExceeds64MiB5000Files": {  };
  "error.core.sync.originalDirectoryChangedWhileQualifyingPlannedParent": {  };
  "error.core.sync.originalSourceChangedWhileQualifyingPlannedParent": {  };
  "error.core.sync.compoundFinalChildSlotOccupiedByAnotherDirectory": {  };
  "error.core.sync.installedSubtreeMemberMissing": {  };
  "error.core.sync.subtreeHasExternalEditPreserveAndAdoptItFirst": {  };
  "error.core.sync.movedNodeIdentityDiffersFromOriginalAdmission": {  };
  "error.core.sync.movedResourceIdentityDiffersFromOriginalAdmission": {  };
  "error.core.sync.movedDirectoryIdentityDiffersFromOriginalAdmission": {  };
  "error.core.sync.relocationPrerequisiteHasExternalChange": {  };
  "error.core.sync.unmovedContentParticipantLostOriginalIdentity": {  };
  "error.core.sync.retiredResourceLostOriginalPhysicalAdmission": {  };
  "error.core.sync.retiredResourceChangedDuringPlanning": {  };
  "error.core.sync.newIncomingFilenameOccupiedByLocalContent": {  };
  "error.core.sync.incomingCreationOccupied": {  };
  "error.core.sync.incomingResourceChangedAdmittedIdentity": {  };
  "error.core.sync.registryNoLongerHasOriginalObservedAdmission": {  };
  "error.core.sync.previouslyCommittedRulesCannotReconstructedAsNewMissingConfiguration": {  };
  "error.core.sync.compoundDirectoryBudgetExceeded": {  };
  "error.core.sync.relocationIncludingPrerequisitesExceeds64MiB5000FileBudget": {  };
  "error.core.sync.installedPhysicalEvidenceUnavailable": {  };
  "error.core.sync.compoundInputDiffersFromExactInstalledPhysicalVersionAdoptExternalContentFirst": {  };
  "error.core.sync.createReplicaOutsidePrivateStateAndExistingLibraries": {  };
  "error.core.sync.eachCoreStateOwnsOneReplicaOfWorkspaceUseIndependentPrivateState": {  };
  "error.core.sync.selectedContentHasIncompleteReceivedTransactionHydrateItBeforeCreatingReplica": {  };
  "error.core.sync.chooseOrMergeEveryConflictingObjectInSelectedTransactionClosure": {  };
  "error.core.sync.replicaCreationExceeds64MiBOr5000Files": {  };
  "error.core.sync.onlyExactOriginalRegisteredResourceLeavesCanJoinMemberRetirementOtherMissingRolesNeedTheirOriginalStructureProof": {  };
  "error.core.sync.operationDoesNotNameSameSyncSetup": {  };
  "error.core.sync.useExistingReplicaBindingAndOriginalOperation": {  };
  "error.core.sync.syncSetupRequiresQualifiedContentInventory": {  };
  "error.core.sync.syncSetupRequiresOriginalCompleteTagsCapture": {  };
  "error.core.sync.replicaManagementRequiresLocalOwner": {  };
  "error.core.sync.resumeOrResolveOriginalReplicaSetupBeforeAllocatingAnother": {  };
  "error.core.sync.rootDoesNotHaveOneCommittedReplicaBinding": {  };
  "error.core.sync.observedConfigurationHasNoInstalledBasisExplicitlyHandleItBeforePublishing": {  };
  "error.core.sync.installedInputPhysicalEvidenceUnavailable": {  };
  "error.core.sync.observedOperationInputDiffersFromReplicaBaseExplicitlyAdoptExternalContentFirst": {  };
  "error.core.sync.observedConfigurationHasNoInstalledBasisExplicitlyHandleItBeforeSaving": {  };
  "error.core.sync.installedSourcePhysicalEvidenceUnavailable": {  };
  "error.core.sync.observedFileDiffersFromOriginalInstalledPhysicalBasisExplicitlyAdoptExternalContentFirst": {  };
  "error.core.sync.admitContainingDirectoryBeforeSynchronizingChildren": {  };
  "error.core.sync.currentBytesDifferFromReplicaSObservedBasePreserveAndExplicitlyAdoptExternalContentBeforePublishing": {  };
  "error.core.sync.explicitlyReviewedReceivedCutUnavailable": {  };
  "error.core.sync.revalidationBlobsExceed5000Files64MiB": {  };
  "error.core.sync.explicitlyReviewedInstalledCutChangedBeforePreparation": {  };
  "error.core.sync.completeExplicitlyReviewedReceivedTransactionReadCutChanged": {  };
  "error.core.sync.selectedReceivedObjectUnavailable": {  };
  "error.core.sync.explicitlyChosenBaseNoLongerCurrentBranch": {  };
  "error.core.sync.preserveMustRetainExactSelectedNativeState": {  };
  "error.core.sync.everyConcurrentDependencyNeedsExplicitDecision": {  };
  "error.core.sync.changedDependencyNeedsOwnSemanticDecision": {  };
  "error.core.sync.selectBoundedNonemptyReviewedCut": {  };
  "error.core.sync.originalReceivedManifestMissing": {  };
  "error.core.sync.reviewedFileMetadataExceeds5000Records": {  };
  "error.core.sync.receivedFileRevisionMissing": {  };
  "error.core.sync.reviewedCutJSONExceeds16MiB": {  };
  "error.core.sync.lifecycleParentClosureCyclicOrExceedsBudget": {  };
  "error.core.sync.exactLifecycleParentOutsideChosenCut": {  };
  "error.core.sync.semanticEvidenceExceeds5000Records": {  };
  "error.core.sync.semanticMetadataExceeds64MiB": {  };
  "error.core.sync.retainedSemanticClosureExceeds64MiB": {  };
  "error.core.sync.actualSemanticTargetHasNoAcceptedReceivedState": {  };
  "error.core.sync.chooseExactSemanticDependencyStateBeforeRevalidation": {  };
  "error.core.sync.semanticObjectHasNoAcceptedReceivedVersionSet": {  };
  "error.core.sync.exactSemanticInputBlobMissing": {  };
  "error.core.sync.semanticInputBudgetOverflow": {  };
  "error.core.sync.semanticInputsExceed64MiB5000Files": {  };
  "error.core.sync.chosenStateHasNoExactRequiredInput": {  };
  "error.core.sync.chosenInputLacksPortableFileRevision": {  };
  "error.core.sync.exactNodeSourceRequired": {  };
  "error.core.sync.chosenSourceChangesCanonicalNodeIdentity": {  };
  "error.core.sync.unsupportedHistoricalSemanticRole": {  };
  "error.core.sync.historicalSemanticBlobDescriptorAbsent": {  };
  "error.core.sync.retainedFileRevisionHasAmbiguousSemanticBytes": {  };
  "error.core.sync.exactPinnedSemanticFileRevisionUnavailable": {  };
  "error.core.sync.bundledSchemaUnavailable": {  };
  "error.core.sync.chosenSchemaRetired": {  };
  "error.core.sync.explicitlyChosenSchemaInvalid": {  };
  "error.core.sync.chosenRulesRetired": {  };
  "error.core.sync.typedTargetOutsideSelectedWorkspace": {  };
  "error.core.sync.chosenTagRegistryHasNoUniqueTypedTarget": {  };
  "error.core.sync.chooseUniqueOwnerOfActualTypedResource": {  };
  "error.core.sync.typedTargetKindUnsupported": {  };
  "error.core.sync.chosenCitationWorkRetired": {  };
  "error.core.sync.chosenWorkControlUnavailable": {  };
  "error.core.sync.chosenCitationTargetNotWork": {  };
  "error.core.sync.chosenWorkPublicationUnavailable": {  };
  "error.core.sync.chosenWorkPublicationAbsentOrInvalid": {  };
  "error.core.sync.chosenSavedDefinitionsMalformed": {  };
  "error.core.sync.chosenQueryReferencesNotExactNativeControls": {  };
  "error.core.sync.chosenDefinitionKeysAmbiguousOrComputed": {  };
  "error.core.sync.embeddedQueryLacksExactPlanOrBinding": {  };
  "error.core.sync.chosenDefinitionNamesAnotherSchemaAuthorityOrLanguage": {  };
  "error.core.sync.queryCallClosureInvalidOrCyclic": {  };
  "error.core.sync.pinnedCalleeSourceChangesLogicalOwnerIdentity": {  };
  "error.core.sync.exactCurrentPinnedCalleeMissing": {  };
  "error.core.sync.queryOwnerClosureExceeds64Records": {  };
  "error.core.sync.schemaCompatibilityCannotProved": {  };
  "error.core.sync.originalQueryBaselineIncompatibleWithChosenCurrentSchema": {  };
  "error.core.sync.completeStaticQueryReadClosureCannotProved": {  };
  "error.core.sync.tagStructureRetainedBudgetOverflow": {  };
  "error.core.sync.retainedSemanticClosurePlusTagStructureExceeds64MiB": {  };
  "error.core.sync.queryNotTypedUnderExactCalleeBaselineClosure": {  };
  "error.core.sync.exactProviderValidatorSeriesRequirementsCannotProved": {  };
  "error.core.sync.actualCallClosureInvalid": {  };
  "error.core.sync.exactClosedQueryCalleeProviderPreflightInvalid": {  };
  "error.core.sync.calleeSchemaRoleLanguageInvalid": {  };
  "error.core.sync.exactRetainedSchemaBaselineInvalid": {  };
  "error.core.sync.queryBaselineClosureExceeds64Records": {  };
  "error.core.sync.nestedQueryScopeCannotProved": {  };
  "error.core.sync.exactDirectoryIdentityHasAmbiguousRoles": {  };
  "error.core.sync.exactDirectoryScopeUnavailable": {  };
  "error.core.sync.semanticRevalidationRequiresExactStableQueryScope": {  };
  "error.core.sync.queryLifecycleClosureInvalid": {  };
  "error.core.sync.chosenSourceViolatesKnownFieldsRequiredInputsOrTypeConstraints": {  };
  "error.core.sync.declaredTypedReferenceClosureUnavailable": {  };
  "error.core.sync.knownFieldHasInvalidComputedReferenceControls": {  };
  "error.core.sync.citationDeclarationNotExactNativeControl": {  };
  "error.core.sync.chosenPublicationValuesCannotProduceAccurateBibliography": {  };
  "error.core.sync.chosenAnnotationsMalformed": {  };
  "error.core.sync.revalidationNeedsOneBoundedExplicitStateCut": {  };
  "error.core.sync.hydrateCompleteReviewedTransactionBeforeSemanticRevalidation": {  };
  "error.core.sync.reviewCompleteReceivedBranchSetExactlyOnce": {  };
  "error.core.sync.reviewExactChosenCurrentBranch": {  };
  "error.core.sync.preserveCannotModifySelectedNativeState": {  };
  "error.core.sync.explicitAfterStateDiffersFromReviewedProposal": {  };
  "error.core.sync.chosenObjectNotInAcceptedReceivedHistory": {  };
  "error.core.sync.everyConcurrentOrRepairedDependencyNeedsOwnExplicitResolution": {  };
  "error.core.sync.reviewExactCompleteDependencyVersionsBeforeRevalidation": {  };
  "error.core.sync.reviewedDependencyCutDiffersFromActualSemanticReadClosure": {  };
  "error.core.sync.exactSemanticEvidenceRemainsUnfulfilled": {  };
  "error.core.sync.originalEvidenceDoesNotMatchReviewedInstalledCut": {  };
  "error.core.sync.installedFileRevisionLacksOriginalObservationOrReplicaInitializationBinding": {  };
  "error.core.sync.exactAdmittedDefinitionControlUnavailable": {  };
  "error.core.sync.exactSelectedSourceLacksAdmittedDefinitionKey": {  };
  "error.core.sync.previouslyCommittedRulesMissingAbsenceNotLegacyDefault": {  };
  "error.core.sync.exactAnnotationInputMalformed": {  };
  "error.core.sync.actualQueryLifecyclesUnavailable": {  };
  "error.core.sync.actualQueryRequiresCompleteOriginalAdmittedCut": {  };
  "error.core.sync.originalAdmittedQueryCutNoLongerRetained": {  };
  "error.core.sync.actualQueryProductsUnavailable": {  };
  "error.core.sync.actualQueryScopeUnavailable": {  };
  "error.core.sync.exactNativeNoteProductMissing": {  };
  "error.core.sync.exactActualQueryProviderInvocationInvalid": {  };
  "error.core.sync.actualNativeProductDemandInvalid": {  };
  "error.core.sync.exactActualQueryProviderInvocationIncomplete": {  };
  "error.core.sync.nativeInputOutsideOriginalRoot": {  };
  "error.core.sync.exactDefaultStyleSelectorUnavailable": {  };
  "error.core.sync.exactDefaultStyleBelongsToAnotherWorkspace": {  };
  "error.core.sync.selectedStyleEntryFunctionUnsupported": {  };
  "error.core.sync.originalStyleResourceBindingMissing": {  };
  "error.core.sync.originalStyleRegistryVersionUnsupported": {  };
  "error.core.sync.exactStyleResourceBindingAmbiguous": {  };
  "error.core.sync.originalStyleSourceMissing": {  };
  "error.core.sync.originalStyleNotUTF8": {  };
  "error.core.sync.originalReviewMembershipChangedBeforeNativeCapture": {  };
  "error.core.sync.actualReviewLifecycleClosureUnavailable": {  };
  "error.core.sync.actualQueryMembershipNotNode": {  };
  "error.core.sync.exactReviewSourceMissing": {  };
  "error.core.sync.exactReviewSourceNotUTF8": {  };
  "error.core.sync.exactReviewScopeUnavailable": {  };
  "error.core.sync.reviewScopeBelongsToAnotherWorkspace": {  };
  "error.core.sync.exactReviewScopeLocationMissing": {  };
  "error.core.sync.exactNativeReviewBlobMissing": {  };
  "error.core.sync.continueExactReadOnlyNativeReviewClosureBeforePreparing": {  };
  "error.core.sync.originalReviewReplicaChanged": {  };
  "error.core.sync.exactNativeReviewCutChangedWhileWorkerRan": {  };
  "error.core.sync.actualNativeReviewMembershipChanged": {  };
  "error.core.sync.actualNativeDependencyHasNoReceivedVersion": {  };
  "error.core.sync.nativeDependencyDiscoveryExceededOriginal32NoteWorkerBudget": {  };
  "error.core.sync.operationIdAlreadyNamesDifferentInput": {  };
  "error.core.sync.originalOperationBelongsToAnotherRequest": {  };
  "error.core.sync.reviewedNativeDependencyCutDiffersFromExactActualReads": {  };
  "error.core.sync.originalPrivatePlanInputChangedWhileNativeWorkerRan": {  };
  "error.core.sync.originalNativeInputParentChanged": {  };
  "error.core.sync.originalNativeNegativeDependencyChanged": {  };
  "error.core.sync.originalNativeBaseMissing": {  };
  "error.core.sync.nativeInputDisappearedDuringCapture": {  };
  "error.core.sync.nativeCompileInputChangedDuringCapture": {  };
  "error.core.sync.nativeAfterInputLocatorsOverlap": {  };
  "error.core.sync.originalInstalledNativeInputMissing": {  };
  "error.core.sync.originalInstalledNativeInputHasExternalEditOrReplacement": {  };
  "error.core.sync.nativeResourceRemovalHasNoOriginalPlanMemberRetirement": {  };
  "error.core.sync.nativeResourceRemovalDiffersFromOriginalPlanFI": {  };
  "error.core.sync.retiredResourceConflictsWithPlannedAfterOutput": {  };
  "error.core.sync.nativeAfterInputExceeds5000Files64MiB": {  };
  "error.core.sync.adoptAndExplicitlyReviewOriginalSettingsConfigurationBeforeStrongNativeValidation": {  };
  "error.core.sync.selectedStyleHasNoOriginalAdmittedNodeOwner": {  };
  "error.core.sync.originalStyleOwnerOutsideReviewedCut": {  };
  "error.core.sync.originalStyleNodeResourceRoleDoesNotMatchExactSelectedState": {  };
  "error.core.sync.selectedStyleNotOriginalAdmittedResourceObject": {  };
  "error.core.sync.newStyleLacksOriginalCreateOnlyResourceMaterialization": {  };
  "error.core.sync.oneExactNativeSourceHasCompetingAfterLocators": {  };
  "error.core.sync.strongNativeValidationRequiresAtMost32ExactNotes": {  };
  "error.core.sync.nativeMainSourceDiffersFromOriginalExactAfterImage": {  };
  "error.core.sync.nativeInputProvenanceExceedsBoundedMetadataBudget": {  };
  "error.core.sync.nativeWorkerDidNotReturnEveryExactCompile": {  };
  "error.core.sync.nativeCompilerReadRequiresExplicitExactObjectInReviewedCut": {  };
  "error.core.sync.originalNativeInputMembershipChangedDuringCapture": {  };
  "error.core.sync.invalidNativeNegativeDependency": {  };
  "error.core.sync.compilerOmittedExistingOriginalNativeInput": {  };
  "error.core.sync.originalNativeNegativeNamespaceUnavailable": {  };
  "error.core.sync.nativeInvocationHasNoOriginalSemanticOwner": {  };
  "error.core.sync.nativeDependencyHasNoExactReviewedReceivedVersions": {  };
  "error.core.sync.reviewedNativePlacementContainsCycle": {  };
  "error.core.sync.exactReviewedNativeParentMissing": {  };
  "error.core.sync.bindReviewToOriginalOperationIdBeforeValidatingNewlyRetiredNativeSource": {  };
  "error.core.sync.actualQueryLifecycleClosureUnavailable": {  };
  "error.core.sync.originalTransactionDependencyClosureExceeds5000Objects": {  };
  "error.core.sync.selectedDependencyHasNoAcceptedReceivedState": {  };
  "error.core.sync.originalTransactionManifestMissing": {  };
  "error.core.sync.originalDependencyHasNoAcceptedReceivedState": {  };
  "error.core.sync.originalDependencyManifestMissing": {  };
  "error.core.sync.semanticReviewBlobsExceedOriginalSyncBudget": {  };
  "error.core.sync.originalInstalledCutChangedDuringSemanticPreparation": {  };
  "error.core.sync.exactReviewedInstalledAdoptionBasisChanged": {  };
  "error.core.sync.exactHistoricalSemanticBytesMissing": {  };
  "error.core.sync.actualSemanticEvidenceEscapedExactReviewedCut": {  };
  "error.core.sync.originalWriterCaptureChangedBeforeSemanticFreezing": {  };
  "error.core.sync.originalQueryMembershipDiffersFromWriterCut": {  };
  "error.core.sync.originalTrashQueryMembershipDiffersFromWriterCut": {  };
  "error.core.sync.frozenSemanticReadsExceedOriginalWriterTransactionBudget": {  };
  "error.core.sync.retainedSemanticInputsExceedOriginalApplicationBudget": {  };
  "error.core.sync.explicitlyAbsentSemanticConfigurationArrivedAfterReview": {  };
  "error.core.sync.exactRetainedSemanticInputNoLongerAvailable": {  };
  "error.core.sync.specifiedReceivedObjectRevisionNotAdmitted": {  };
  "error.core.sync.specifiedObjectRevisionUnavailable": {  };
  "error.core.sync.specifiedRevisionHasNoSuchFile": {  };
  "error.core.sync.specifiedExactHistoryBlobUnavailable": {  };
  "error.core.sync.historyPageSizeMustBetween1And100": {  };
  "error.core.sync.cursorDoesNotBelongToSpecifiedObjectSReceivedRecords": {  };
  "error.core.sync.receivedHistoryRecordExceedsPageBudget": {  };
  "error.core.sync.managedSyncLocalOwnerOperation": {  };
  "error.core.sync.transportMustOutsideCoreSPrivateStateAndWorkingLibraries": {  };
  "history.retainedCommittedSource": {  };
  "history.admittedExternalPreimage": {  };
  "history.currentSourceNotSaved": {  };
  "history.retentionLimited": {  };
  "history.sourceOnlyPreview": {  };
  "recovery.attemptFenced": {  };
  "recovery.originalDecisionExists": {  };
  "recovery.currentFileRetained": {  };
  "recovery.libraryCreationIncomplete": {  };
  "recovery.createTargetAbsent": {  };
  "recovery.bytesObservationOnly": {  };
  "recovery.currentFilesRetained": {  };
  "recovery.operationPending": { operationId: string };
  "recovery.frozenPlanRetained": { planId: string };
  "recovery.replicaCutUnqualified": {  };
  "recovery.tagsRoleUnqualified": {  };
  "recovery.writeParentBindingMissing": {  };
  "recovery.absentParentReplaced": {  };
  "recovery.absentParentUnavailable": {  };
  "recovery.directoryMatches": {  };
  "recovery.directoryChanged": {  };
  "recovery.currentBytesGuarded": {  };
  "recovery.objectBindingUnproven": {  };
  "recovery.materializedObjectMissing": {  };
  "recovery.parentHasNoMember": {  };
  "recovery.memberParentAbsent": {  };
  "recovery.createdDirectoryBindingRequired": {  };
  "recovery.plannedDirectoryAbsent": {  };
  "recovery.materializedDirectoryMissing": {  };
  "recovery.canonicalRenameIntermediate": {  };
  "recovery.relocationMembershipChanged": {  };
  "recovery.operationUnresolved": { operationId: string };
  "inventory.pathUnavailable": { path: string };
  "inventory.directoryEnumerationCapped": { path: string };
  "inventory.entriesCapped": {  };
  "inventory.blockedObjectSkipped": { path: string };
  "inventory.sourceBudgetReached": {  };
  "inventory.rulesJsonRequired": {  };
  "inventory.rulesFormatUnsupported": {  };
  "inventory.rulesArrayMissing": { array: string };
  "inventory.rulesPathInvalid": { array: string };
  "inventory.rulesPathUnsupported": { path: string };
  "inventory.rulesInvalid": {  };
  "recovery.compoundDirectoryParent": {  };
  "recovery.compoundNamespaceRetained": {  };
  "recovery.compoundFileRetained": {  };
  "recovery.compoundCreateOutput": {  };
  "recovery.retiredResourceRetained": {  };
  "error.engine.citations.citationOwnerBudget": {  };
  "error.engine.citations.citationDeclarationRequired": {  };
  "error.engine.citations.citationEntryBudget": {  };
  "error.engine.citations.citationKeyInvalid": {  };
  "error.engine.citations.citationWorkRequired": {  };
  "error.engine.citations.citationRenameSourceUnavailable": {  };
  "error.engine.citations.citationRenameCoverageIncomplete": {  };
  "error.engine.citations.citationSourceStale": {  };
  "error.engine.citations.citationEditSourceRequired": {  };
  "error.engine.citations.citationInsertionBoundaryInvalid": {  };
  "error.engine.citations.citationInsertionWriterRequired": {  };
  "error.engine.citations.citationTargetUnavailable": {  };
  "error.engine.citations.citationTargetStaticRequired": {  };
  "error.engine.citations.citationTrailingArgumentsUnavailable": {  };
  "error.engine.citations.citationReadbackFailed": {  };
  "error.engine.citations.citationAsciiKeyRequired": {  };
  "error.engine.citations.citationAliasLabelConflict": {  };
  "error.engine.citations.citationKeyOtherWork": {  };
  "error.engine.citations.citationExistingAliasRequired": {  };
  "error.engine.citations.citationKeyUnboundConflict": {  };
  "error.engine.citations.citationAliasChoiceRequired": {  };
  "error.engine.citations.citationSuggestionInvalid": {  };
  "error.engine.citations.citationSuggestionBudget": {  };
  "error.engine.citations.citationEntriesUnavailable": {  };
  "error.engine.citations.citationOwnerAmbiguous": {  };
  "error.engine.citations.citationDocumentIdentityChanged": {  };
  "error.engine.citations.citationDistinctKeyRequired": {  };
  "error.engine.citations.citationBindingRequired": {  };
  "error.engine.citations.citationKeySourceOrDestinationInvalid": {  };
  "error.engine.citations.citationDocumentLabelCollision": {  };
  "error.engine.citations.citationRenameReadbackFailed": {  };
  "error.engine.citations.crossReferenceBindingUnverified": {  };
  "error.engine.citations.crossReferenceUniqueLabelRequired": {  };
  "error.engine.citations.crossReferenceDistinctLabelRequired": {  };
  "error.engine.citations.crossReferenceMarkerSemanticsChanged": {  };
  "error.engine.citations.crossReferenceLabelInvalid": {  };
  "error.engine.citations.crossReferenceLabelBindingRequired": {  };
  "error.engine.citations.crossReferenceDestinationUsed": {  };
  "error.engine.citations.crossReferenceSourceStale": {  };
  "error.engine.citations.crossReferenceMainSourceRequired": {  };
  "error.engine.citations.crossReferenceTargetUnsupported": {  };
  "error.engine.citations.crossReferenceAuthorLabelExists": {  };
  "error.engine.citations.crossReferenceTargetRewriteRejected": {  };
  "error.engine.citations.crossReferenceReadbackFailed": {  };
  "error.engine.citations.nativeLinkBindingRequired": {  };
  "error.engine.citations.crossReferenceLinkBindingRequired": {  };
  "error.engine.citations.nativeLinkSourceStale": {  };
  "error.engine.citations.nativeLinkDirectRequired": {  };
  "error.engine.citations.nativeLinkStaticTargetRequired": {  };
  "error.engine.citations.nativeLinkSpreadUnsupported": {  };
  "error.engine.citations.nativeLinkPlainBodyRequired": {  };
  "error.engine.citations.nativeLinkFormattedBodyPreserved": {  };
  "error.engine.citations.nativeLinkWriterUnavailable": {  };
  "error.engine.editor.richStyleUnverified": {  };
  "error.engine.editor.cellTextInvalid": {  };
  "error.engine.editor.stringInvalid": {  };
  "error.engine.editor.nativeStringReadbackFailed": {  };
  "error.engine.editor.sourceStale": {  };
  "error.engine.editor.sourceSyntaxInvalid": {  };
  "error.engine.editor.textSlotUnavailable": {  };
  "error.engine.editor.imageBindingUnverified": {  };
  "error.engine.editor.bodyInsertionUnavailable": {  };
  "error.engine.editor.headingLevelUnverified": {  };
  "error.engine.editor.mathUnavailable": {  };
  "error.engine.editor.rawUnavailable": {  };
  "error.engine.editor.cellSlotUnavailable": {  };
  "error.engine.editor.textReadbackNontext": {  };
  "error.engine.editor.textBoundaryUnavailable": {  };
  "error.engine.editor.rangeStaleOrInvalid": {  };
  "error.engine.editor.constructUncertified": {  };
  "error.engine.editor.patchesOverlap": {  };
  "error.engine.editor.nativeReparseFailed": {  };
  "error.engine.editor.headingLevelBounds": {  };
  "error.engine.editor.mathDelimitersUnsupported": {  };
  "error.engine.editor.mathInvalid": {  };
  "error.engine.editor.imagePathInvalid": {  };
  "error.engine.editor.listCountBounds": {  };
  "error.engine.editor.linkSchemeUnsupported": {  };
  "error.engine.editor.rawBudget": {  };
  "error.engine.editor.codeLanguageInvalid": {  };
  "error.engine.editor.subtitleTitleRequired": {  };
  "error.engine.editor.titleSetterUnavailable": {  };
  "error.engine.editor.titleCommentAmbiguous": {  };
  "error.engine.editor.titleArgumentUnavailable": {  };
  "error.engine.editor.titleSeparatorAmbiguous": {  };
  "error.engine.editor.runInRootScopeRequired": {  };
  "error.engine.editor.runInScopeUncertified": {  };
  "error.engine.editor.runInParagraphRequired": {  };
  "error.engine.editor.headingLabelAmbiguous": {  };
  "error.engine.editor.tableRectangleRequired": {  };
  "error.engine.editor.listItemUnavailable": {  };
  "error.engine.editor.listIndentAmbiguous": {  };
  "error.engine.editor.listIndentPredecessorRequired": {  };
  "error.engine.editor.listAlreadyOutermost": {  };
  "error.engine.editor.formattedListSplitUnsupported": {  };
  "error.engine.editor.listSplitBoundaryInvalid": {  };
  "error.engine.editor.formatBindingUnverified": {  };
  "error.engine.editor.formatEndpointsUnavailable": {  };
  "error.engine.editor.formatCrossesSlots": {  };
  "error.engine.editor.formatEmptySelection": {  };
  "error.engine.editor.formatSplitsNativeEscape": {  };
  "error.engine.editor.formatCrossesUncertifiedContent": {  };
  "error.engine.everyday.rootBlockUnavailable": {  };
  "error.engine.everyday.multilineConversionUnsupported": {  };
  "error.engine.everyday.headingConversionUnverified": {  };
  "error.engine.everyday.listBindingUnverified": {  };
  "error.engine.everyday.blockConversionUnsupported": {  };
  "error.engine.everyday.conversionChangesStructure": {  };
  "error.engine.everyday.rootBlockNotCurrent": {  };
  "error.engine.everyday.moveDirectionUnknown": {  };
  "error.engine.everyday.adjacentBlockUnavailable": {  };
  "error.engine.everyday.blockMovementBarrier": {  };
  "error.engine.lib.literalTextInvalid": {  };
  "error.engine.numbering.numberingBounds": {  };
  "error.engine.numbering.numberingExclusionInvalid": {  };
  "error.engine.numbering.numberingExclusionUnmatched": {  };
  "error.engine.numbering.numberingReadbackFailed": {  };
  "error.engine.style.styleSourceStale": {  };
  "error.engine.world.frozenPathRelativeRequired": {  };
  "error.engine.world.frozenPathUtf8Required": {  };
  "error.engine.world.frozenPathControlsUnsupported": {  };
  "error.engine.world.sourceByteBudget": {  };
  "error.engine.world.dependencyRootLinkUnsupported": {  };
  "error.engine.world.mainRootConfinementRequired": {  };
  "error.engine.world.mainParentMissing": {  };
  "error.engine.world.mainOutsideRoot": {  };
  "error.engine.world.mainPathInvalid": {  };
  "error.engine.world.mainPathLinkUnsupported": {  };
  "error.engine.world.styleByteBudget": {  };
  "error.engine.world.styleEntryIdentifierRequired": {  };
  "error.engine.world.styleRelativePathRequired": {  };
  "error.engine.world.stylePathInvalid": {  };
  "error.engine.world.styleAliasesMain": {  };
  "error.engine.world.authorSourceReservedPath": {  };
  "error.engine.world.frozenFileReservedPath": {  };
  "error.engine.world.frozenStyleMismatch": {  };
  "error.engine.world.authorFileReservedPath": {  };
  "error.engine.world.frozenRootAbsoluteRequired": {  };
  "error.engine.world.frozenMainOutsideRoot": {  };
  "error.engine.world.frozenMainByteBudget": {  };
  "error.engine.world.frozenFileByteBudget": {  };
  "error.engine.world.frozenInputSizeOverflow": {  };
  "error.engine.world.frozenInputByteBudget": {  };
  "error.engine.world.frozenMainMismatch": {  };
  "error.engine.world.frozenPathDuplicate": {  };
  "error.engine.notes.sourceStale": {  };
  "error.engine.notes.frozenIntentUnsupported": {  };
  "error.engine.notes.frozenMainUnauthorized": {  };
  "error.engine.notes.frozenModuleMismatch": {  };
  "error.engine.notes.frozenOutputUnavailable": {  };
  "error.engine.notes.endnoteOriginUncertified": {  };
  "error.engine.notes.endnoteCallOriginUnavailable": {  };
  "error.engine.notes.noteBodySlotRequired": {  };
  "error.engine.notes.noteBodyInvalid": {  };
  "error.engine.notes.noteOriginUnavailable": {  };
  "error.engine.notes.endnotesFrozenInputRequired": {  };
  "error.engine.notes.equationCaptionNumberingChoice": {  };
  "error.engine.notes.equationReferencesUnresolved": {  };
  "error.engine.notes.insertionBoundaryUncertified": {  };
  "error.engine.notes.notePatchesOverlap": {  };
  "error.engine.notes.noteRangeStale": {  };
  "error.engine.notes.noteSyntaxCheckFailed": {  };
  "error.engine.notes.captionOriginStale": {  };
  "error.engine.notes.captionPositionInvalid": {  };
  "error.engine.notes.captionSlotUnavailable": {  };
  "error.engine.notes.captionComputed": {  };
  "error.engine.notes.captionNumberingInvalid": {  };
  "error.engine.notes.numberingPatternInvalid": {  };
  "error.engine.notes.argumentDynamic": {  };
  "error.engine.notes.argumentDuplicate": {  };
  "error.engine.notes.argumentBoundaryUnavailable": {  };
  "error.engine.reason.syntaxInvalid": {  };
  "error.engine.reason.showRuleUnverified": {  };
  "error.engine.reason.headingLevelRule": {  };
  "error.engine.reason.libraryStyleUnverified": {  };
  "error.engine.reason.numberingHeaderUnverified": {  };
  "error.engine.reason.standardBindingUnverified": {  };
  "error.engine.reason.numberingRuleCustom": {  };
  "error.engine.reason.endnotesFrozenModuleRequired": {  };
  "error.engine.reason.entryAmbiguous": {  };
  "error.engine.reason.slotAmbiguous": {  };
  "error.engine.reason.valueComputedOrUnsupported": {  };
  "error.engine.reason.equationOriginUnverified": {  };
  "error.engine.reason.referenceArgumentsComplex": {  };
  "error.engine.reason.referenceKindProofRequired": {  };
  "error.engine.reason.referenceOriginDynamic": {  };
  "error.engine.reason.referenceTargetComputed": {  };
  "error.engine.reason.noteBindingUnverified": {  };
  "error.engine.reason.noteBodyComputed": {  };
  "error.engine.reason.citationBindingUnverified": {  };
  "error.engine.reason.citationBudget": {  };
  "engine.render.displayTreeBudget": {  };
  "error.engine.render.endnotesModuleUncertified": {  };
  "error.engine.render.endnotesRoleAmbiguous": {  };
  "error.engine.paged.pageBudget": {  };
  "error.engine.paged.pdfBudget": {  };
  "error.engine.editor.titleNotLossless": { status: string };
  "error.engine.editor.subtitleNotLossless": { status: string };
  "error.engine.editor.runInBindingUnverified": { binding: string };
  "error.engine.citations.insertionBindingUnverified": { binding: string };
  "error.engine.style.parameterNotLossless": { parameter: string };
  "error.engine.style.parameterInvalid": { parameter: string };
  "error.engine.tableClipboard.rowNotRectangular": { row: number };
  "error.engine.world.frozenVirtualPathInvalid": {  };
  "error.engine.world.dependencyRootUnavailable": {  };
  "error.engine.world.mainDirectoryUnavailable": {  };
  "error.engine.world.styleVirtualPathInvalid": {  };
  "error.engine.world.runtimeEntryPathInvalid": {  };
  "error.engine.notes.frozenCompilationFailed": {  };
  "error.engine.embeddedQuery.syntaxIncomplete": {  };
  "error.engine.embeddedQuery.declarationUncertified": {  };
  "error.engine.citations.sourceGeneratedOrReused": {  };
  "error.engine.citations.optionsDynamic": {  };
  "error.engine.tableClipboard.tableClipboardByteBudget": {  };
  "error.engine.tableClipboard.tableClipboardNulUnsupported": {  };
  "error.engine.tableClipboard.tableClipboardQuotesInvalid": {  };
  "error.engine.tableClipboard.tableClipboardQuoteUnterminated": {  };
  "error.engine.tableClipboard.tableClipboardCellBudget": {  };
  "error.engine.tableEditor.originUnverified": {  };
  "error.engine.tableEditor.cellDynamic": {  };
  "error.engine.tableEditor.cellExplicitRequired": {  };
  "error.engine.tableEditor.cellBodyPositionalRequired": {  };
  "error.engine.tableEditor.cellDuplicateArgument": {  };
  "error.engine.tableEditor.rowspanDynamic": {  };
  "error.engine.tableEditor.colspanDynamic": {  };
  "error.engine.tableEditor.cellArgumentUnsupported": {  };
  "error.engine.tableEditor.cellBodyGeneratedOrDuplicate": {  };
  "error.engine.tableEditor.cellBodyUniqueRequired": {  };
  "error.engine.tableEditor.cellOriginOutside": {  };
  "error.engine.tableEditor.commentsOrRulesUnlocatable": {  };
  "error.engine.tableEditor.namedArgumentsAfterCells": {  };
  "error.engine.tableEditor.argumentDuplicate": {  };
  "error.engine.tableEditor.columnsPositiveIntegerRequired": {  };
  "error.engine.tableEditor.dynamicFormatUnsortable": {  };
  "error.engine.tableEditor.headerExplicitRequired": {  };
  "error.engine.tableEditor.headerDynamic": {  };
  "error.engine.tableEditor.headerArgumentsUnsupported": {  };
  "error.engine.tableEditor.headerEmpty": {  };
  "error.engine.tableEditor.cellsGenerated": {  };
  "error.engine.tableEditor.columnsMissing": {  };
  "error.engine.tableEditor.cellsBoundedRequired": {  };
  "error.engine.tableEditor.headerRowIncomplete": {  };
  "error.engine.tableEditor.tableEmpty": {  };
  "error.engine.tableEditor.tableBudget": {  };
  "error.engine.tableEditor.spanCrossesRow": {  };
  "error.engine.tableEditor.spansOverlap": {  };
  "error.engine.tableEditor.rectangleIncomplete": {  };
  "error.engine.tableEditor.selectionOutside": {  };
  "error.engine.tableEditor.selectionSplitsMergedCell": {  };
  "error.engine.tableEditor.targetSpanOutside": {  };
  "error.engine.tableEditor.targetSpansOverlap": {  };
  "error.engine.tableEditor.mergedCellCrossesHeader": {  };
  "error.engine.tableEditor.targetSlotsUncovered": {  };
  "error.engine.tableEditor.insertionOutside": {  };
  "error.engine.tableEditor.insertionSplitsMergedCell": {  };
  "error.engine.tableEditor.deletionInvalid": {  };
  "error.engine.tableEditor.deletionSplitsMergedCell": {  };
  "error.engine.tableEditor.movementOutside": {  };
  "error.engine.tableEditor.movementSplitsMergedCell": {  };
  "error.engine.tableEditor.movementChangesHeader": {  };
  "error.engine.tableEditor.pasteTargetInvalid": {  };
  "error.engine.tableEditor.pasteBudget": {  };
  "error.engine.tableEditor.pasteExpansionRequired": {  };
  "error.engine.tableEditor.clipboardTextBudget": {  };
  "error.engine.tableEditor.clipboardSpanOutside": {  };
  "error.engine.tableEditor.clipboardHeaderIncompatible": {  };
  "error.engine.tableEditor.clipboardSpansOverlap": {  };
  "error.engine.tableEditor.clipboardRectangleIncomplete": {  };
  "error.engine.tableEditor.pasteMergesFormats": {  };
  "error.engine.tableEditor.clipboardHeaderOutside": {  };
  "error.engine.tableEditor.clipboardTopologyUnsupported": {  };
  "error.engine.tableEditor.tableNotCurrent": {  };
  "error.engine.tableEditor.tableSourceStale": {  };
  "error.engine.tableEditor.pasteTargetOutside": {  };
  "error.engine.tableEditor.mergeCrossesHeader": {  };
  "error.engine.tableEditor.selectionEmpty": {  };
  "error.engine.tableEditor.mergeFormatsDiffer": {  };
  "error.engine.tableEditor.splitOriginRequired": {  };
  "error.engine.tableEditor.headerWholeRowRequired": {  };
  "error.engine.tableEditor.headerOutside": {  };
  "error.engine.tableEditor.transposeHeaderUnsupported": {  };
  "error.engine.tableEditor.transposeStylesUnsupported": {  };
  "error.engine.tableEditor.targetTopologyUnsupported": {  };
  "error.api.builtinModule.originalDistributionMismatch": {  };
  "error.api.builtinModule.ownerChanged": {  };
  "error.api.builtinModule.ownerDirectoryMissing": {  };
  "error.api.builtinModule.wrongResource": {  };
  "error.api.builtinModule.registrationAmbiguous": {  };
  "error.api.builtinModule.acceptedVersionMissing": {  };
  "error.api.builtinModule.originalBytesDiffer": {  };
  "error.api.builtinModule.unownedLocationOccupied": {  };
  "error.api.builtinModule.sourceBudget": {  };
  "error.api.builtinModule.sourceEncoding": {  };
  "error.api.builtinModule.outsideLibrary": {  };
  "error.api.builtinModule.absenceUnproved": {  };
  "error.api.builtinModule.locationOccupied": {  };
  "error.api.builtinModule.operationOwnerMismatch": {  };
  "error.api.builtinModule.originalLookupRequired": {  };
  "error.api.builtinModule.wrongImportPlan": {  };
  "error.api.export.sessionUnavailable": {  };
  "error.api.export.invalidConversionRequestId": {  };
  "error.api.export.cancelBudget": {  };
  "error.api.export.persistentConversionDirectoryMissing": {  };
  "error.api.export.conversionStillRunning": {  };
  "error.api.export.conversionDirectoryMissing": {  };
  "error.api.export.originalRequestPreservationFailed": {  };
  "error.api.export.requestFreezeFailed": {  };
  "error.api.export.originalRequestIncomplete": {  };
  "error.api.export.originalRequestUnreadable": {  };
  "error.api.export.originalRequestRecordIncomplete": {  };
  "error.api.export.conversionRequestReuse": {  };
  "error.api.export.originalConversionRequestPreservationFailed": {  };
  "error.api.export.originalDocxStageChanged": {  };
  "error.api.export.frozenQueryExpired": {  };
  "error.api.export.frozenQueryAlreadyBound": {  };
  "error.api.export.originalQueryOutputExpired": {  };
  "error.api.export.queryLibraryMismatch": {  };
  "error.api.export.uploadBudget": {  };
  "error.api.export.uploadEncoding": {  };
  "error.api.export.templateInspectionIncomplete": {  };
  "error.api.export.outputRequestMissing": {  };
  "error.api.export.invalidRequestOrSourceLength": {  };
  "error.api.export.unknownStylePolicy": {  };
  "error.api.export.originalOutputExpired": {  };
  "error.api.export.outputRequestReuse": {  };
  "error.api.export.cacheBudget": {  };
  "error.api.export.originalSessionUnavailable": {  };
  "error.api.export.outputExpired": {  };
  "error.api.export.outputNotGenerated": {  };
  "error.api.export.lossConfirmationRequired": {  };
  "error.api.export.confirmationRequired": {  };
  "error.api.export.generatedFileMissing": {  };
  "error.api.export.invalidDownloadRange": {  };
  "error.api.export.invalidContentType": {  };
  "error.api.export.importFormatRequired": {  };
  "error.api.export.invalidImportOperationId": {  };
  "error.api.export.importLibraryMismatch": {  };
  "error.api.export.importDoesNotUseExternalBackend": {  };
  "error.api.export.captionPairingNeedsExactWord": {  };
  "error.api.export.exactDocxIntermediateMissing": {  };
  "error.api.export.wrongImportOperation": {  };
  "error.api.export.importLossConfirmationRequired": {  };
  "error.api.export.wordAnalysisIncomplete": {  };
  "error.api.export.bibliographyProposalIncomplete": {  };
  "error.api.exportConversion.templateBudget": {  };
  "error.api.exportConversion.templateEncoding": {  };
  "error.api.exportConversion.officeTemplateUnsupported": {  };
  "error.api.exportConversion.sourceOutsideFrozenRoot": {  };
  "error.api.exportConversion.reviewModeRequired": {  };
  "error.api.exportConversion.frozenSchemaUnavailable": {  };
  "error.api.exportConversion.ordinaryFileHasNoReview": {  };
  "error.api.exportConversion.libraryCannotFallBackToOrdinary": {  };
  "error.api.exportConversion.libraryAdmissionRequired": {  };
  "error.api.exportConversion.citationsNeedManagedCut": {  };
  "error.api.exportConversion.reviewSourceMissing": {  };
  "error.api.exportConversion.savedReviewSourceRequired": {  };
  "error.api.exportConversion.noteDirectoryMissing": {  };
  "error.api.writing.editorSessionTemporarilyUnavailable": {  };
  "error.api.exportConversion.externalBackendUnused": {  };
  "error.api.exportConversion.embeddedQueryFormat": {  };
  "error.api.exportConversion.templateOrBindingsUnsupported": {  };
  "error.api.exportConversion.bindingsRequireTemplate": {  };
  "error.api.exportConversion.invalidFrozenHtmlContract": {  };
  "error.api.exportConversion.frozenQueryContractUnreadable": {  };
  "error.api.exportConversion.conversionIncomplete": {  };
  "error.api.exportConversion.unknownFormat": {  };
  "error.api.exportConversion.invalidFrozenPagedContract": {  };
  "error.api.writing.documentSessionUnavailable": {  };
  "error.api.writing.editorSessionUnavailable": {  };
  "error.api.exportConversion.saveCurrentDraftBeforeNativeExport": {  };
  "error.api.exportConversion.saveOtherDraftBeforeNativeExport": {  };
  "error.api.exportConversion.citationOwnerAmbiguous": {  };
  "error.api.exportConversion.frozenSchemaEncoding": {  };
  "error.api.exportConversion.savedWorkTypeUnavailable": {  };
  "error.api.exportConversion.savedPublicationUnavailable": {  };
  "error.api.exportConversion.fieldBindingMissingField": {  };
  "error.api.exportConversion.literalBindingMissingText": {  };
  "error.api.exportConversion.unsupportedCellBinding": {  };
  "error.api.exportConversion.literalMissing": {  };
  "error.api.exportConversion.fieldMissing": {  };
  "error.api.exportConversion.queryBindingMissingResult": {  };
  "error.api.exportConversion.querySelectionNotBound": {  };
  "error.api.exportConversion.queryRegionNeedsFrozenResult": {  };
  "error.api.exportConversion.unknownBibliographyFormat": {  };
  "error.api.hosted.contentUnavailable": {  };
  "error.api.hosted.authenticationExpired": {  };
  "error.api.hosted.userBudget": {  };
  "error.api.hosted.importBackupNeedsSeparatePermission": {  };
  "error.api.hosted.navigationTargetPermission": {  };
  "error.api.hosted.wholeLibraryOutputPermission": {  };
  "error.api.hosted.structureTargetPermission": {  };
  "error.api.hosted.resourceCollectionPermission": {  };
  "error.api.hosted.resourcePermission": {  };
  "error.api.hosted.configurationWriteNeedsRead": {  };
  "error.api.hosted.directoryScopePermission": {  };
  "error.api.hosted.providerPermissionIds": {  };
  "error.api.hosted.syncPairingRequired": {  };
  "error.api.hosted.invalidUserOrTokenDigest": {  };
  "error.api.hosted.legacyDownloadNeedsExport": {  };
  "error.api.hosted.trashReadOnlyPermissions": {  };
  "error.api.hosted.definitionHistoryNeedsRead": {  };
  "error.api.hosted.officeImportPermission": {  };
  "error.api.hosted.reviewWritePermission": {  };
  "error.api.hosted.fieldPermissionIds": {  };
  "error.api.hosted.resourceGrantPermission": {  };
  "error.api.hosted.sessionExpiredWithDraft": {  };
  "error.api.hosted.sessionUnavailable": {  };
  "error.api.hosted.openSessionBudget": {  };
  "error.api.hosted.serviceUnavailable": {  };
  "error.api.hosted.serviceIncomplete": {  };
  "error.api.hosted.originDenied": {  };
  "error.api.hosted.sessionExpired": {  };
  "error.api.hosted.searchTermBudget": {  };
  "error.api.hosted.previewSourceBudget": {  };
  "error.api.hosted.previewBusy": {  };
  "error.api.hosted.previewIncomplete": {  };
  "error.api.hosted.downloadCountBudget": {  };
  "error.api.hosted.downloadByteBudget": {  };
  "error.api.hosted.policyGenerationConflict": {  };
  "error.api.hosted.policyGenerationExhausted": {  };
  "error.api.hosted.policyEncodingFailed": {  };
  "error.api.media.metadataReadIncomplete": {  };
  "error.api.media.resourceNotRegistered": {  };
  "error.api.media.resourceVersionChanged": {  };
  "error.api.media.notePreviewBasisChanged": {  };
  "error.api.media.previewOwnerMissing": {  };
  "error.api.media.queryPreviewBasisChanged": {  };
  "error.api.media.previewManifestChanged": {  };
  "error.api.media.previewObjectChanged": {  };
  "error.api.media.thumbnailVersionChanged": {  };
  "error.api.media.thumbnailBytesUnavailable": {  };
  "error.api.media.resourceBytesUnavailable": {  };
  "error.api.media.importBudget": {  };
  "error.api.media.uploadBase64Invalid": {  };
  "error.api.processing.sessionLibraryMismatch": {  };
  "error.api.processing.libraryRequired": {  };
  "error.api.processing.settingsObjectVersion": {  };
  "error.api.processing.settingsEncoding": {  };
  "error.api.processing.invalidDefaultsOrVocabulary": {  };
  "error.api.processing.originalSettingsBudget": {  };
  "error.api.processing.originalSettingsJson": {  };
  "error.api.processing.originalSettingsVersion": {  };
  "error.api.processing.changedSettingsEncoding": {  };
  "error.api.processing.changedSettingsBudget": {  };
  "error.api.processing.settingsUtf8": {  };
  "error.api.processing.settingsJson": {  };
  "error.api.processing.originalProcessingEncoding": {  };
  "error.api.processing.originalLookupRequired": {  };
  "error.api.processing.operationPlanMismatch": {  };
  "error.api.recognition.originalBasisChanged": {  };
  "error.api.recognition.runtimeUnavailable": {  };
  "error.api.recognition.jobStorageUnavailable": {  };
  "error.api.recognition.invalidOperationId": {  };
  "error.api.recognition.jobUnavailable": {  };
  "error.api.recognition.parallelBudget": {  };
  "error.api.recognition.inputBudget": {  };
  "error.api.recognition.inputEncoding": {  };
  "error.api.recognition.inputLength": {  };
  "error.api.recognition.invalidFormatOrSettings": {  };
  "error.api.recognition.invalidPurposeOrSettings": {  };
  "error.api.recognition.docxSchemeUnsupported": {  };
  "error.api.recognition.retainedJobCountBudget": {  };
  "error.api.recognition.retainedByteBudget": {  };
  "error.api.recognition.previewParallelBudget": {  };
  "error.api.recognition.pagePreviewUnavailable": {  };
  "error.api.recognition.localTargetCannotBeHosted": {  };
  "error.api.recognition.targetOutsideLibrary": {  };
  "error.api.recognition.fieldsUnavailable": {  };
  "error.api.recognition.textExtractionUnavailable": {  };
  "error.api.recognition.originalPlanUnavailable": {  };
  "error.api.recognition.originalSettingsExpired": {  };
  "error.api.remoteSync.serverAddressRequired": {  };
  "error.api.remoteSync.secureRootAddressRequired": {  };
  "error.api.remoteSync.invalidCredential": {  };
  "error.api.remoteSync.clientInitializationFailed": {  };
  "error.api.remoteSync.invalidServerAddress": {  };
  "error.api.remoteSync.connectionIncomplete": {  };
  "error.api.remoteSync.responseBudget": {  };
  "error.api.remoteSync.responseInterrupted": {  };
  "error.api.remoteSync.invalidResponse": {  };
  "error.api.remoteSync.pairingMismatch": {  };
  "error.api.remoteSync.invalidTransferId": {  };
  "error.api.remoteSync.stateUnavailable": {  };
  "error.api.remoteSync.transferRequestReuse": {  };
  "error.api.remoteSync.transferAlreadyRunning": {  };
  "error.api.remoteSync.retainedTransferBudget": {  };
  "error.api.remoteSync.transferStopped": {  };
  "error.api.remoteSync.originalTransferMissing": {  };
  "error.api.remoteSync.localPairingRequired": {  };
  "error.api.remoteSync.localPairingMismatch": {  };
  "error.api.remoteSync.localTransferBudget": {  };
  "error.api.remoteSync.invalidUploadProgress": {  };
  "error.api.remoteSync.uploadTicketMissing": {  };
  "error.api.remoteSync.chunkNotAcknowledged": {  };
  "error.api.remoteSync.remotePairingOrBudgetMismatch": {  };
  "error.api.remoteSync.catalogPageDiscontinuous": {  };
  "error.api.remoteSync.catalogIncomplete": {  };
  "error.api.remoteSync.recordLengthMismatch": {  };
  "error.api.remoteSync.chunkEncoding": {  };
  "error.api.remoteSync.chunkMismatch": {  };
  "error.api.writing.styleLibraryMismatch": {  };
  "error.api.writing.libraryOrNoteRequired": {  };
  "error.api.writing.separateStyleProposalsRequired": {  };
  "error.api.writing.styleEditIncomplete": {  };
  "error.api.writing.styleSyntaxInvalid": {  };
  "error.api.writing.styleChangeMissing": {  };
  "error.api.writing.compilationSessionUnavailable": {  };
  "error.api.writing.committedStyleStateUnavailable": {  };
  "error.api.writing.styleOutsideLibrary": {  };
  "error.api.writing.editorBasisExpired": {  };
  "error.api.writing.editSourceBudget": {  };
  "error.api.writing.sourceHashMismatch": {  };
  "error.api.writing.editorMappingIncomplete": {  };
  "error.api.writing.endnotesSourceMissing": {  };
  "error.api.writing.editIncomplete": {  };
  "error.api.exportConversion.externalArtifactMissing": {  };
  "error.api.exportConversion.pdfFileMissing": {  };
  "error.api.exportConversion.savedCitationOwnerEncoding": {  };
  "error.api.exportConversion.workOutsideSavedCut": {  };
  "error.api.exportConversion.savedWorkAmbiguous": {  };
  "error.api.exportConversion.savedWorkEncoding": {  };
  "error.api.exportConversion.draftProjectionUnavailable": {  };
  "error.api.exportConversion.uniqueTitleUnavailable": {  };
  "error.api.exportConversion.queryTableBudget": {  };
  "error.api.exportConversion.queryColumnMismatch": {  };
  "error.api.exportConversion.frozenHtmlBodyMissing": {  };
  "error.api.exportConversion.qualifiedFieldsUnavailable": {  };
  "error.api.exportConversion.draftOwnerMismatch": {  };
  "error.api.exportConversion.workDeclarationRequired": {  };
  "error.api.exportConversion.workIdentityMissing": {  };
  "error.api.exportConversion.workLibraryRequired": {  };
  "error.api.exportConversion.publicationUnavailable": {  };
  "error.api.exportConversion.pdfCompileFailed": {  };
  "error.api.exportConversion.fieldNotUnique": { name: string };
  "error.api.exportConversion.cellEncodingFailed": {  };
  "error.api.exportConversion.unknownDocxBinding": { kind: string };
  "error.api.hostEnvironment.dataAnchorMissing": { name: string };
  "error.api.hostEnvironment.dataAnchorNotAbsolute": { name: string };
  "error.api.hostEnvironment.dataDirectoryUnsupported": {  };
  "error.api.hostEnvironment.persistentDataDirectoryRequired": {  };
  "error.api.hostEnvironment.dataDirectoryResolutionFailed": { path: string };
  "error.api.hostEnvironment.browserConfirmationMissing": {  };
  "error.api.hostEnvironment.browserHandoffStillUnconfirmed": {  };
  "error.api.hostEnvironment.browserInitializationFailed": { hresult: string };
  "error.api.hostEnvironment.browserLauncherUnsupported": {  };
  "error.api.hostEnvironment.browserHandoffTimedOut": {  };
  "error.api.hostEnvironment.browserLauncherRejected": {  };
  "error.api.remoteSync.remoteRejected": { status: number };
  "error.api.remoteSync.pairingAndFreezing": {  };
  "error.api.remoteSync.transferComplete": {  };
  "error.api.remoteSync.transferTimedOut": {  };
  "error.api.remoteSync.stopping": {  };
  "error.api.remoteSync.recordAcknowledged": {  };
  "error.api.remoteSync.recordRetained": {  };
  "error.api.hostedConfiguration.invalidDeployment": {  };
  "error.api.hostedConfiguration.invalidStyleInputs": {  };
  "error.api.hostedConfiguration.invalidConfiguredResource": {  };
  "error.api.hostedConfiguration.invalidConfiguredDependency": {  };
  "error.api.hostedConfiguration.invalidOwnedResource": {  };
  "error.api.hostedConfiguration.invalidDirectoryScope": {  };
  "error.api.hostedConfiguration.syncPairingMismatch": {  };
  "error.api.hostedConfiguration.deploymentMismatch": {  };
  "error.api.hostedConfiguration.policyGenerationExhausted": {  };
  "error.api.hostedConfiguration.persistedPairingMismatch": {  };
  "error.api.hostedConfiguration.explicitOriginRequired": {  };
  "error.api.hostedConfiguration.secureOriginRequired": {  };
  "error.api.hostedConfiguration.invalidOrigin": {  };
  "error.api.export.interruptedExternalConversion": {  };
  "error.api.export.interruptedGeneration": {  };
  "error.api.export.cancellationRequested": {  };
  "error.api.export.generatedFileBudget": {  };
  "error.api.export.previewBudget": {  };
  "error.api.exportConversion.originalFrozenStageRecovered": {  };
  "error.api.exportConversion.nativeSourceSummary": {  };
  "error.api.exportConversion.queryOutsideFormatScope": {  };
  "error.api.exportConversion.queryOutsideFormat": {  };
  "error.api.exportConversion.pdfSummary": { pages: number };
  "error.api.exportConversion.nativePackageNotRecoveryBackup": {  };
  "error.api.exportConversion.wholeLibraryScope": {  };
  "error.api.exportConversion.nativePackageSummary": { files: number };
  "error.api.exportConversion.docxQueryStructure": {  };
  "error.api.exportConversion.queryIncomplete": {  };
  "error.api.exportConversion.embeddedBodyNotSelected": {  };
  "error.api.exportConversion.docxFieldStructure": {  };
  "error.api.exportConversion.xlsxSourceStyleUnmapped": {  };
  "error.api.exportConversion.bibliographySummary": { works: number };
  "error.api.media.imageFormatUnsupported": {  };
  "error.api.media.imageDecodeUnavailable": {  };
  "error.api.media.imageOrientationInvalid": {  };
  "error.api.media.imageTransformUnsupported": {  };
  "error.api.media.imageBytesUndecodable": {  };
  "error.api.media.formatReaderUnavailable": {  };
  "error.api.media.pdfStructuralProfileUnsupported": {  };
  "error.api.media.pdfUnreadable": {  };
  "error.api.media.pdfEncrypted": {  };
  "error.api.media.pdfPageBudget": {  };
  "error.api.media.pdfInheritanceCycle": {  };
  "error.api.media.pdfPageDictionaryInvalid": {  };
  "error.api.media.pdfPageReferenceInvalid": {  };
  "error.api.media.pdfMediaBoxMissing": {  };
  "error.api.media.pdfMediaBoxNotRectangle": {  };
  "error.api.media.pdfRectangleInvalid": {  };
  "error.api.media.pdfRectangleNotNumeric": {  };
  "error.api.media.pdfPageSizeInvalid": {  };
  "error.api.media.pdfCropUnsupported": {  };
  "error.api.media.pdfUserUnitUnsupported": {  };
  "error.api.media.pdfRotationInvalid": {  };
  "error.api.media.wavHeaderIncomplete": {  };
  "error.api.media.wavLengthMismatch": {  };
  "error.api.media.wavChunkHeaderIncomplete": {  };
  "error.api.media.wavChunkLengthOverflow": {  };
  "error.api.media.wavChunkOutsideBytes": {  };
  "error.api.media.wavFormatAmbiguous": {  };
  "error.api.media.wavDataAmbiguous": {  };
  "error.api.media.wavFormatMissing": {  };
  "error.api.media.wavDataMissing": {  };
  "error.api.media.wavFormatIncomplete": {  };
  "error.api.media.wavTimebaseOverflow": {  };
  "error.api.media.wavSamplingUnsupported": {  };
  "error.api.media.wavAudioEmpty": {  };
  "error.api.media.mp4ChunkHeaderInvalid": {  };
  "error.api.media.mp4ExtendedHeaderIncomplete": {  };
  "error.api.media.mp4LengthOutOfRange": {  };
  "error.api.media.mp4ChunkOutsideBytes": {  };
  "error.api.media.mp4FieldIncomplete": {  };
  "error.api.media.mp4SampleBudget": {  };
  "error.api.media.mp4CompositionOffsetUnsupported": {  };
  "error.api.media.mp4SampleSizeTableInvalid": {  };
  "error.api.media.mp4ChunkOffsetsAmbiguous": {  };
  "error.api.media.mp4ChunkOffsetsInvalid": {  };
  "error.api.media.mp4ExtendedOffsetsInvalid": {  };
  "error.api.media.mp4SampleChunksInvalid": {  };
  "error.api.media.mp4SampleChunksDiscontinuous": {  };
  "error.api.media.mp4FirstChunkMissing": {  };
  "error.api.media.mp4ChunksExceedSamples": {  };
  "error.api.media.mp4MediaSampleEmpty": {  };
  "error.api.media.mp4SampleRangeOverflow": {  };
  "error.api.media.mp4SamplesOutsideMedia": {  };
  "error.api.media.mp4SampleTimelineIncomplete": {  };
  "error.api.media.mp4FragmentedUnsupported": {  };
  "error.api.media.mp4MediaDataMissing": {  };
  "error.api.media.mp4EditedTimelineUnsupported": {  };
  "error.api.media.mp4TrackTypeIncomplete": {  };
  "error.api.media.mp4TimeHeaderVersionInvalid": {  };
  "error.api.media.mp4TimeRangeInvalid": {  };
  "error.api.media.mp4ExternalSourcesUnsupported": {  };
  "error.api.media.mp4DataReferenceInvalid": {  };
  "error.api.media.mp4MediaMustBeInternal": {  };
  "error.api.media.mp4SampleTimelineInvalid": {  };
  "error.api.media.mp4SampleTimeInvalid": {  };
  "error.api.media.mp4SampleCountOverflow": {  };
  "error.api.media.mp4SampleTimeOverflow": {  };
  "error.api.media.mp4TimeHeaderMismatch": {  };
  "error.api.media.mp4SampleCountsMismatch": {  };
  "error.api.media.mp4MultipleFormatsUnsupported": {  };
  "error.api.media.mp4SampleDescriptionInvalid": {  };
  "error.api.media.mp4SampleDescriptionAmbiguous": {  };
  "error.api.media.mp4SampleReferenceAmbiguous": {  };
  "error.api.media.mp4VideoFormatUnsupported": {  };
  "error.api.media.mp4VideoDimensionsEmpty": {  };
  "error.api.media.mp4TrackHeaderVersionInvalid": {  };
  "error.api.media.mp4VideoTransformUnsupported": {  };
  "error.api.media.mp4VideoCropUnsupported": {  };
  "error.api.media.mp4PixelAspectUnsupported": {  };
  "error.api.media.mp4MultipleVideoTracksUnsupported": {  };
  "error.api.media.mp4AudioFormatUnsupported": {  };
  "error.api.media.mp4MultipleAudioTracksUnsupported": {  };
  "error.api.media.mp4SupportedTrackMissing": {  };
  "error.api.media.resourceAdmissionPending": { path: string };
  "error.api.media.thumbnailUnavailable": {  };
  "error.api.media.mp4BoxNotUnique": { boxKind: string };
  "error.api.writing.draftOutsideLibrary": {  };
  "error.api.writing.stylePlanLibraryMismatch": {  };
  "error.api.writing.styleConfigurationObjectRequired": {  };
  "error.api.writing.styleBooleanRequired": {  };
  "error.api.writing.enabledStyleModuleRequired": {  };
  "error.api.writing.ordinaryProfileChanged": {  };
  "error.api.writing.noteDirectoryMissing": {  };
  "error.api.writing.ownedEndnotesModuleRequired": {  };
  "error.api.writing.moduleChangedDuringCapture": {  };
  "error.api.hostedHistoryApi.savedSourceReadable": {  };
  "error.api.hostedHistoryApi.savedSourceUnreadable": {  };
  "error.api.hostedHistoryApi.sourceOnlyPreview": {  };
  "error.api.hostedHistoryApi.retainedHistoryBoundary": {  };
  "error.api.hostedHistoryApi.externalBasisWarning": {  };
  "error.api.hostedHistoryApi.committedDraftProtectionWarning": {  };
  "error.api.processing.sharedDefaultsPlan": {  };
  "error.api.hosted.currentBasisChanged": {  };
  "error.api.hosted.operationContentConflict": {  };
  "error.api.hosted.stableIdentityRequired": {  };
  "error.api.hosted.originalHistoryUnavailable": {  };
  "error.api.hosted.installedLibraryRuleRequired": {  };
  "error.api.hosted.fileOperationIncomplete": {  };
  "error.api.hosted.draftRebased": {  };
  "error.api.hosted.authorizedPreviewUnavailable": {  };
  "error.api.remoteSync.transferEncodingFailed": {  };
  "error.api.remoteSync.transferFailed": {  };
  "error.api.remoteSync.transferRecordUnavailable": {  };
  "error.api.writing.defaultStyleNotInstalled": {  };
  "error.api.writing.styleSourceSyntaxWarning": {  };
  "error.api.writing.customStyleControlWarning": {  };
  "error.api.writing.stylePlanChange": { action: string; path: string; bytes: number };
  "error.api.recognition.mainlandOfficialDocumentTitle": {  };
  "error.api.recognition.mainlandInvoiceTitle": {  };
  "error.api.recognition.nativeImportPlan": {  };
  "error.api.export.frozenQueryPreview": {  };
  "error.api.exportConversion.unsupportedContentControl": {  };
  "error.api.exportConversion.xlsxAnchorDescription": { name: string; sheet: string; columns: number; capacity: number };
  "error.api.exportConversion.unknownFieldPreserved": { source: string };
  "error.api.exportConversion.completeFrozenRowsPreview": {  };
  "error.api.exportConversion.selectedTemplateFieldsPreview": {  };
  "error.api.exportConversion.reviewSuggestionAppendix": { state: string; replacement: string };
  "error.api.exportConversion.reviewSuggestionCommentOnly": {  };
  "error.api.exportConversion.reviewSuggestionDowngrade": {  };
  "error.api.exportConversion.dataSheetName": {  };
  "error.api.hostedBuiltinModule.originalModuleBasisChanged": {  };
  "error.api.hostedBuiltinModule.moduleDependencyUnavailable": {  };
  "error.api.hostedBuiltinModule.moduleNameConflict": {  };
  "error.api.hostedBuiltinModule.bundledModuleRequired": {  };
  "error.api.hostedCitations.citationBasisChanged": {  };
  "error.api.hostedCitations.generatedInputNameConflict": {  };
  "error.api.hostedCitations.citationCountLimit": {  };
  "error.api.hostedCitations.citationInputBudget": {  };
  "error.api.hostedCitations.publicationFieldsUnavailable": {  };
  "error.api.hostedCitations.duplicateCitationSelection": {  };
  "error.api.hostedCitations.offlineInputResourceConflict": {  };
  "error.api.hostedCitations.staticWorkDeclarationRequired": {  };
  "error.api.hostedCitations.generatedBibliographyOccupied": {  };
  "error.api.hostedCitations.citationPreviewBusy": {  };
  "error.api.hostedCitations.citationCatalogBudget": {  };
  "error.api.hostedCitations.citationCompileBusy": {  };
  "error.api.hostedCitations.renameQualificationUnavailable": {  };
  "error.api.hosted.requiredFieldMissing": { field: string };
  "error.api.hostedCitations.insertionPositionRequired": {  };
  "error.api.hostedCitations.sourceRangeRequired": {  };
  "error.api.hostedCitations.unknownCitationForm": {  };
  "error.api.hostedCitations.referenceNumberUnavailable": {  };
  "error.api.hostedCitations.nativeReferenceTargetUnavailable": {  };
  "error.api.hostedCitations.uniqueExecutionOriginRequired": {  };
  "error.api.hostedCitations.unknownCrossReferenceForm": {  };
  "error.api.hostedCitations.objectRangeRequired": {  };
  "error.api.hostedCitations.uniqueNativeObjectRequired": {  };
  "error.api.hostedCitations.labelledReferenceFormUnsupported": {  };
  "error.api.hostedCitations.unknownCitationOperation": {  };
  "error.api.hostedCitations.bibliographyCatalogBudget": {  };
  "error.api.hostedCitations.boundedAsciiCitationKeyRequired": {  };
  "error.api.hostedCitations.bibliographyDeclarationUneditable": {  };
  "error.api.hostedCitations.citationKeyExists": {  };
  "error.api.hostedCitations.staticDeclarationProposalUnavailable": {  };
  "error.api.hostedContentImport.importMemberBudget": {  };
  "error.api.hostedContentImport.authorizedImportMemberBudget": {  };
  "error.api.hostedContentImport.collectionCatalogBudget": {  };
  "error.api.hostedContentImport.importBasisChanged": {  };
  "error.api.hostedContentImport.nativePackageInvalid": {  };
  "error.api.hostedContentImport.importOriginalSizeLimit": {  };
  "error.api.hostedContentImport.importOriginalEncodingInvalid": {  };
  "error.api.hostedContentImport.importOriginalSizeRange": {  };
  "error.api.hostedContentImport.bibliographyOriginalUnqualified": {  };
  "error.api.hostedContentImport.importProposalUnqualified": {  };
  "error.api.hostedDefinition.definitionBasisUnavailable": {  };
  "error.api.hostedDefinition.canonicalOperationIdRequired": {  };
  "error.api.hostedDefinition.definitionProposalBudget": {  };
  "error.api.hostedDefinition.nativeDraftProposalUnavailable": {  };
  "error.api.hostedDefinition.definitionProposalCountLimit": {  };
  "error.api.hostedEditor.editorMappingIncomplete": {  };
  "error.api.hostedEditor.previewBusy": {  };
  "error.api.hostedEditor.editProposalIncomplete": {  };
  "error.api.hostedEditor.nativeEditUnsupported": {  };
  "error.api.hostedEditor.authorizedDependenciesChanged": {  };
  "error.api.hostedEditor.authorizedPreviewUnavailable": {  };
  "error.api.hostedEmbeddedQuery.nativeQueryBasisUnavailable": {  };
  "error.api.hostedEmbeddedQuery.queryOriginCheckIncomplete": {  };
  "error.api.hostedEmbeddedQuery.singleQueryProposalRequired": {  };
  "error.api.hostedFields.originalQueryExpired": {  };
  "error.api.hostedFields.frozenQueryCacheBudget": {  };
  "error.api.hostedFields.fieldBasisChanged": {  };
  "error.api.hostedFields.fieldQualificationUnavailable": {  };
  "error.api.hostedFields.fieldOperationUnresolved": {  };
  "error.api.hostedFields.fieldBasisCapacity": {  };
  "error.api.hostedHistoryApi.explicitDraftChoiceRequired": {  };
  "error.api.hostedHistoryApi.restoreInputFreezeFailed": {  };
  "error.api.hostedInputs.inputBasisChanged": {  };
  "error.api.hostedInputs.inputBasisBudget": {  };
  "error.api.hostedKnowledgeLinks.linkBasisChanged": {  };
  "error.api.hostedKnowledgeLinks.hostedAbsolutePathUnavailable": {  };
  "error.api.hostedKnowledgeLinks.linkDictionaryBasisBudget": {  };
  "error.api.hostedKnowledgeLinks.linkResultBudget": {  };
  "error.api.hostedKnowledgeLinks.linkAddressKindRequired": {  };
  "error.api.hostedLibrary.libraryBasisChanged": {  };
  "error.api.hostedLibrary.libraryBasisCapacity": {  };
  "error.api.hostedLibrary.configurationSourceBudget": {  };
  "error.api.hostedLibrary.schemaInvalid": {  };
  "error.api.hostedLibrary.libraryRulesInvalid": {  };
  "error.api.hostedLibrary.librarySettingsObjectRequired": {  };
  "error.api.hostedLibrary.separateSourceAndControlProposals": {  };
  "error.api.hostedLibrary.styleControlEditUnsupported": {  };
  "error.api.hostedLibrary.styleSourceInvalid": {  };
  "error.api.hostedLibrary.configurationRawJsonRequired": {  };
  "error.api.hostedLibrary.configurationSourceRequired": {  };
  "error.api.hostedLibrary.configurationPreviewBudget": {  };
  "error.api.hostedLibrary.compileBibliographyBudget": {  };
  "error.api.hostedLibrary.compileOriginalBasisBudget": {  };
  "error.api.hostedLibrary.compileBodyInputBudget": {  };
  "error.api.hostedLibrary.compileEnvironmentBudget": {  };
  "error.api.hostedLibrary.compileEnvironmentInputRetained": {  };
  "error.api.hostedMedia.resourceBasisChanged": {  };
  "error.api.hostedMedia.resourceDeliveryExpired": {  };
  "error.api.hostedMedia.resourceDeliveryBudget": {  };
  "error.api.hostedMedia.resourceTargetBasisBudget": {  };
  "error.api.hostedMedia.resourceDeliveryCacheBudget": {  };
  "error.api.hostedMedia.resourceCatalogBudget": {  };
  "error.api.hostedMedia.resourceOffsetInvalid": {  };
  "error.api.hostedMedia.stableResourceReferenceRequired": {  };
  "error.api.hostedMedia.resourceResolutionBudget": {  };
  "error.api.hostedNavigation.stableFragmentInvalid": {  };
  "error.api.hostedNavigation.stableLinkLengthBudget": {  };
  "error.api.hostedNavigation.stableLinkFragmentCount": {  };
  "error.api.hostedNavigation.stableNoteReferenceRequired": {  };
  "error.api.hostedNavigation.labelCompileInputUnavailable": {  };
  "error.api.hostedNavigation.labelCompileBasisBudget": {  };
  "error.api.hostedNavigation.explicitLabelFragmentRequired": {  };
  "error.api.hostedNavigationRegistry.navigationBasisChanged": {  };
  "error.api.hostedNavigationRegistry.navigationOriginalUnavailable": {  };
  "error.api.hostedNavigationRegistry.canonicalOperationIdRequired": {  };
  "error.api.hostedNavigationRegistry.tagDisplayNameLength": {  };
  "error.api.hostedNavigationRegistry.tagBasisCapacity": {  };
  "error.api.hostedNavigationRegistry.tagRegistryBudget": {  };
  "error.api.hostedNavigationRegistry.navigationProposalBudget": {  };
  "error.api.hostedOffice.outputBasisChanged": {  };
  "error.api.hostedOffice.outputRequestIdInvalid": {  };
  "error.api.hostedOffice.exactDraftOutputRequired": {  };
  "error.api.hostedOffice.duplicateEmbeddedQueryBinding": {  };
  "error.api.hostedOffice.embeddedQueryResultMismatch": {  };
  "error.api.hostedOffice.fieldOutputInputBudget": {  };
  "error.api.hostedOffice.nativeLibraryPackageBudget": {  };
  "error.api.hostedOffice.nativeOfflineBibliographyBudget": {  };
  "error.api.hostedOffice.nativeBibliographyDeclarationRequired": {  };
  "error.api.hostedOffice.bibliographyOutputBudget": {  };
  "error.api.hostedOffice.officeTemplateSizeLimit": {  };
  "error.api.hostedOffice.officeFileEncodingInvalid": {  };
  "error.api.hostedOffice.officeConversionBusy": {  };
  "error.api.hostedOffice.officeTemplateInvalid": {  };
  "error.api.hostedOffice.officeOutputRequestInvalid": {  };
  "error.api.hostedOffice.templateSlotBindingInvalid": {  };
  "error.api.hostedOffice.docxQuerySlotRequired": {  };
  "error.api.hostedOffice.savedBodyRequiredForReviewOutput": {  };
  "error.api.hostedOffice.officeInputBudget": {  };
  "error.api.hostedOffice.annotationOutputBudget": {  };
  "error.api.hostedOffice.officeArtifactBudget": {  };
  "error.api.hostedOffice.legacyOutputUuidRequired": {  };
  "error.api.hostedOffice.durableConversionDirectoryRequired": {  };
  "error.api.hostedOffice.outputRequestInputConflict": {  };
  "error.api.hostedOffice.officeArtifactCacheCapacity": {  };
  "error.api.hostedOffice.exactArtifactConfirmationRequired": {  };
  "error.api.hostedOffice.artifactDownloadOffsetInvalid": {  };
  "error.api.hostedOfficeImport.wordImportBasisChanged": {  };
  "error.api.hostedOfficeImport.wordOriginalSizeLimit": {  };
  "error.api.hostedOfficeImport.wordOriginalEncodingInvalid": {  };
  "error.api.hostedOfficeImport.wordOriginalSizeRange": {  };
  "error.api.hostedOfficeImport.externalImportUnresolved": {  };
  "error.api.hostedOfficeImport.externalImportDirectoryRequired": {  };
  "error.api.hostedOfficeImport.importRequestInputConflict": {  };
  "error.api.hostedOfficeImport.wordImportRequestInvalid": {  };
  "error.api.hostedOfficeImport.docxExternalConverterUnused": {  };
  "error.api.hostedOfficeImport.captionOptionsBudget": {  };
  "error.api.hostedOfficeImport.externalImportCapacity": {  };
  "error.api.hostedOfficeImport.externalImportResultUnconfirmed": {  };
  "error.api.hostedOfficeImport.captionAnalysisDocxRequired": {  };
  "error.api.hostedOfficeImport.wordOriginalAnalysisUnavailable": {  };
  "error.api.hostedOfficeImport.originalImportIdInvalid": {  };
  "error.api.hostedOwnerBackup.backupBasisChanged": {  };
  "error.api.hostedOwnerBackup.backupResultUnqualified": {  };
  "error.api.hostedOwnerBackup.backupRequestIdInvalid": {  };
  "error.api.hostedOwnerBackup.backupDeliveryCacheCapacity": {  };
  "error.api.hostedOwnerBackup.backupDeliveryEncodingFailed": {  };
  "error.api.hostedOwnerBackup.backupDownloadOffsetInvalid": {  };
  "error.api.hostedQuery.queryFrozenInputBudget": {  };
  "error.api.hostedQuery.queryDefinitionBasisChanged": {  };
  "error.api.hostedQuery.queryUnavailable": {  };
  "error.api.hostedQuery.existingRulesRequired": {  };
  "error.api.hostedQueryProviders.providerFingerprintRequired": {  };
  "error.api.hostedQueryScopes.existingRulesConfigurationRequired": {  };
  "error.api.hostedResourceCollections.collectionBasisChanged": {  };
  "error.api.hostedResourceCollections.collectionReadBudget": {  };
  "error.api.hostedResourceCollections.expandedInputCountLimit": {  };
  "error.api.hostedResourceCollections.collectionInputBudget": {  };
  "error.api.hostedResourceCollections.explicitExpandedInputCountLimit": {  };
  "error.api.hostedResourceCollections.resourceOriginalSizeLimit": {  };
  "error.api.hostedResourceCollections.resourceOriginalEncodingInvalid": {  };
  "error.api.hostedResourceCollections.resourceFilenameInvalid": {  };
  "error.api.hostedResourceCollections.resourceImportBasisBudget": {  };
  "error.api.hostedReview.reviewBasisChanged": {  };
  "error.api.hostedReview.reviewOperationUnresolved": {  };
  "error.api.hostedReview.reviewTargetUnsupported": {  };
  "error.api.hostedReview.unknownReviewOperation": {  };
  "error.api.hostedReview.annotationAssetMismatch": {  };
  "error.api.hostedReview.reviewReadBudget": {  };
  "error.api.hostedReview.reviewBasisCapacity": {  };
  "error.api.hostedReview.reviewBasisCacheBudget": {  };
  "error.api.hostedReview.proofreadCompileUnavailable": {  };
  "error.api.hostedReview.exactBodyTreeRequired": {  };
  "error.api.hostedReview.proofreadIncomplete": {  };
  "error.api.hostedReview.proofreadResultCapacity": {  };
  "error.api.hostedReview.proofreadBasisBudget": {  };
  "error.api.hostedReview.selectionSplitsUtf16": {  };
  "error.api.hostedReview.selectionOutsideSavedBody": {  };
  "error.api.hostedReview.exactUtf16SelectionRequired": {  };
  "error.api.hostedReview.selectionRangeInvalid": {  };
  "error.api.hostedReview.writableBodyInsertionRequired": {  };
  "error.api.hostedReview.reviewTargetKindUnsupported": {  };
  "error.api.hostedReview.unknownReviewPurpose": {  };
  "error.api.hostedReview.mediaSuggestionUnsupported": {  };
  "error.api.hostedReview.textSuggestionRangeRequired": {  };
  "error.api.hostedReview.originalDiscussionMissing": {  };
  "error.api.hostedReview.explicitDiscussionStateRequired": {  };
  "error.api.hostedReview.textSuggestionMediaReattachUnsupported": {  };
  "error.api.hostedReview.proofreadOptionsInvalid": {  };
  "error.api.hostedReview.exactProofreadResultsRequired": {  };
  "error.api.hostedReview.proofreadSelectionCount": {  };
  "error.api.hostedReview.proofreadSourceRangeUnavailable": {  };
  "error.api.hostedReview.reviewSaveBudget": {  };
  "error.api.hostedStructure.structureBasisChanged": {  };
  "error.api.hostedStructure.structureRulesRequired": {  };
  "error.api.hostedStructure.structureOperationUnresolved": {  };
  "error.api.hostedStructure.unknownStructureOperation": {  };
  "error.api.hostedStructure.fixedDestinationSlotRequired": {  };
  "error.api.hostedStructure.configurationSourceObjectRequired": {  };
  "error.api.hostedStructure.explicitReferenceInputsInvalid": {  };
  "error.api.hostedStructure.explicitReferencesUnused": {  };
  "error.api.hostedStructure.structureInputsMismatch": {  };
  "error.api.hostedStructure.createdBodyTitleBudget": {  };
  "error.api.hostedStructure.textEncodingUnsupported": {  };
  "error.api.hostedStructure.createdMarkupUnsupported": {  };
  "error.api.hostedStructure.bodyModeInvalid": {  };
  "error.api.hostedStructure.createdTypesFieldsBudget": {  };
  "error.api.hostedStructure.typeCombinationUnavailable": {  };
  "error.api.hostedStructure.exactCreatedFieldIdRequired": {  };
  "error.api.hostedStructure.createdFieldDependenciesUnavailable": {  };
  "error.api.hostedStructure.createdContextConstraintsUnavailable": {  };
  "error.api.hostedStructure.relationTargetQualificationRequired": {  };
  "error.api.hostedStructure.typeCreationFormBudget": {  };
  "error.api.hostedStructure.templateBasisBudget": {  };
  "error.api.hostedStructure.structureRequestBudget": {  };
  "error.api.hostedStructure.explicitReferenceInputBudget": {  };
  "error.api.hostedStructure.originalTrashIdRequired": {  };
  "error.api.hostedStructure.wholeTreeBasisBudget": {  };
  "error.api.hostedStructure.renameDestinationSlotInvalid": {  };
  "error.api.hostedStructure.moveNameMustRemain": {  };
  "error.api.hostedStructure.templateParameterMismatch": {  };
  "error.api.hostedStructure.templateParametersUnavailable": {  };
  "error.api.hostedStructure.structureProtectionBudget": {  };
  "error.api.hostedSyncTransport.syncDownloadCapacity": {  };
  "error.api.hostedSyncTransport.syncRecordEncodingFailed": {  };
  "error.api.hostedSyncTransport.syncDownloadBudget": {  };
  "error.api.hostedSyncTransport.syncRecordMetadataInvalid": {  };
  "error.api.hostedSyncTransport.syncRecordLengthConflict": {  };
  "error.api.hostedSyncTransport.syncUploadBudget": {  };
  "error.api.hostedSyncTransport.syncChunkBudget": {  };
  "error.api.hostedSyncTransport.syncChunkEncodingInvalid": {  };
  "error.api.hostedSyncTransport.syncChunkPositionInvalid": {  };
  "error.api.hostedSyncTransport.syncDuplicateChunkConflict": {  };
  "error.api.hostedHistoryApi.restoreBasisUnavailable": {  };
  "error.api.hostedLibrary.originalOperationUnavailable": {  };
  "error.api.hostedKnowledgeLinks.conversionUnavailable": {  };
  "error.api.hostedOfficeImport.originalOperationUnavailable": {  };
  "error.api.hostedSyncTransport.recordRejected": { code: string };
  "error.api.hostedStructure.titleEncodingUnsupported": {  };
  "output.hostedOffice.notRecoveryBackup": {  };
  "output.hostedOffice.nativeLibrarySummary": { fileCount: number };
  "output.hostedOffice.bibliographySummary": {  };
  "output.hostedOffice.pdfSummary": { pageCount: number };
  "error.api.hostedMedia.originalRetained": {  };
  "error.api.hostedOffice.resultUnknown": {  };
  "operation.hostedOfficeImport.cancelRequested": {  };
  "error.api.hostedEditor.proposalPreviewFailed": {  };
  "error.api.hostedEditor.authorizedCompilationFailed": {  };
  "error.api.legacyOffice.canonicalV4OperationRequired": {  };
  "error.api.legacyOffice.conversionScopeInvalid": {  };
  "error.api.legacyOffice.adapterAbsolutePathRequired": {  };
  "error.api.legacyOffice.adapterConfigReadFailed": {  };
  "error.api.legacyOffice.adapterConfigFileInvalid": {  };
  "error.api.legacyOffice.adapterConfigInvalid": {  };
  "error.api.legacyOffice.adapterDeclarationInvalid": {  };
  "error.api.legacyOffice.nativeWpsDeclarationRequired": {  };
  "error.api.legacyOffice.libreOfficeWpsUnsupported": {  };
  "error.api.legacyOffice.independentProfileAvailable": {  };
  "error.api.legacyOffice.libreOfficeFiltersUnavailable": {  };
  "error.api.legacyOffice.nativeWpsValidatorUnavailable": {  };
  "error.api.legacyOffice.configuredAdapterAvailable": {  };
  "error.api.legacyOffice.configuredDirectionUnavailable": {  };
  "error.api.legacyOffice.inputSizeRange": {  };
  "error.api.legacyOffice.docInputInvalid": {  };
  "error.api.legacyOffice.docxIntermediateInvalid": {  };
  "error.api.legacyOffice.wpsRenamedDocx": {  };
  "error.api.legacyOffice.wpsRenamedDoc": {  };
  "error.api.legacyOffice.nativeWpsUnverified": {  };
  "error.api.legacyOffice.preservationCreateFailed": {  };
  "error.api.legacyOffice.preservationWriteFailed": {  };
  "error.api.legacyOffice.bodyPreservationUnverified": {  };
  "error.api.legacyOffice.imagePreservationUnverified": {  };
  "error.api.legacyOffice.formulaPreservationUnverified": {  };
  "error.api.legacyOffice.commentPreservationUnverified": {  };
  "error.api.legacyOffice.replyPreservationUnverified": {  };
  "error.api.legacyOffice.resolvedStateUnverified": {  };
  "error.api.legacyOffice.revisionPreservationUnverified": {  };
  "error.api.legacyOffice.profileCreateFailed": {  };
  "error.api.legacyOffice.conversionReceiptEncodingFailed": {  };
  "error.api.legacyOffice.originalRecordIncomplete": {  };
  "error.api.legacyOffice.originalRecordInvalid": {  };
  "error.api.legacyOffice.originalRecordReadFailed": {  };
  "error.api.legacyOffice.originalRecordDecodeFailed": {  };
  "error.api.legacyOffice.originalArtifactUnavailable": {  };
  "error.api.legacyOffice.originalArtifactBoundaryChanged": {  };
  "error.api.legacyOffice.originalArtifactReadFailed": {  };
  "error.api.legacyOffice.originalArtifactChanged": {  };
  "error.api.legacyOffice.originalConversionPending": {  };
  "error.api.legacyOffice.canonicalOperationRequired": {  };
  "error.api.legacyOffice.recoveryRootAbsoluteRequired": {  };
  "error.api.legacyOffice.recoveryRootCreateFailed": {  };
  "error.api.legacyOffice.recoveryRootInvalid": {  };
  "error.api.legacyOffice.recoveryRootUnavailable": {  };
  "error.api.legacyOffice.originalRequestNotRegistered": {  };
  "error.api.legacyOffice.operationRecoveryCreateFailed": {  };
  "error.api.legacyOffice.operationRecoveryReadFailed": {  };
  "error.api.legacyOffice.operationRecoveryBoundaryChanged": {  };
  "error.api.legacyOffice.operationInputConflict": {  };
  "error.api.legacyOffice.originalReceiptInputMismatch": {  };
  "error.api.legacyOffice.originalWorkspaceUnavailable": {  };
  "error.api.legacyOffice.originalWorkspaceOutsideBoundary": {  };
  "error.api.legacyOffice.originalBytesMismatch": {  };
  "error.api.legacyOffice.originalSuccessArtifactMismatch": {  };
  "error.api.legacyOffice.originalInputEncodingFailed": {  };
  "error.api.legacyOffice.completionEncodingFailed": {  };
  "error.api.legacyOffice.completionPersistenceFailed": {  };
  "error.api.legacyOffice.workRootAbsoluteRequired": {  };
  "error.api.legacyOffice.workRootCreateFailed": {  };
  "error.api.legacyOffice.workRootQualificationFailed": {  };
  "error.api.legacyOffice.independentWorkspaceCreateFailed": {  };
  "error.api.legacyOffice.cancelledBeforeStart": {  };
  "error.api.legacyOffice.outputDirectoryCreateFailed": {  };
  "error.api.legacyOffice.libreOfficeNativeWpsUnsupported": {  };
  "error.api.legacyOffice.libreOfficeMissing": {  };
  "error.api.legacyOffice.libreOfficeVersionUnavailable": {  };
  "error.api.legacyOffice.writerFiltersUnavailable": {  };
  "error.api.legacyOffice.observedCommentMinutePrecision": {  };
  "error.api.legacyOffice.observedRepliesFlattened": {  };
  "error.api.legacyOffice.observedResolvedStateLost": {  };
  "error.api.legacyOffice.observedRevisionMinutePrecision": {  };
  "error.api.legacyOffice.profileUrlInvalid": {  };
  "error.api.legacyOffice.configuredWpsNotStarted": {  };
  "error.api.legacyOffice.nativeConverterNotConfigured": {  };
  "error.api.legacyOffice.detectedBackendRequired": {  };
  "error.api.legacyOffice.conversionLogCreateFailed": {  };
  "error.api.legacyOffice.conversionDiagnosticCreateFailed": {  };
  "error.api.legacyOffice.conversionCancelled": {  };
  "error.api.legacyOffice.conversionTimeout": {  };
  "error.api.legacyOffice.conversionProcessUnknown": {  };
  "error.api.legacyOffice.conversionFailed": {  };
  "error.api.legacyOffice.lateOutputWithheld": {  };
  "error.api.legacyOffice.conversionStartFailed": {  };
  "error.api.legacyOffice.converterChangedInput": {  };
  "error.api.legacyOffice.generatedWithUnverifiedLosses": {  };
  "error.api.legacyOffice.outputMissing": {  };
  "error.api.legacyOffice.outputFileInvalid": {  };
  "error.api.legacyOffice.outputBoundaryUnavailable": {  };
  "error.api.legacyOffice.outputWorkspaceUnavailable": {  };
  "error.api.legacyOffice.outputOutsideWorkspace": {  };
  "error.api.legacyOffice.outputReadFailed": {  };
  "error.api.legacyOffice.outputFormatMismatch": {  };
  "error.api.legacyOffice.executionPathBudget": { limit: number };
  "error.api.legacyOffice.completionIncomplete": { code: string };
  "error.api.legacyOffice.diagnosticReadFailed": {  };
  "error.api.legacyOffice.diagnosticNotUtf8": {  };
  "error.api.knowledge.ordinaryNativeSession": {  };
  "error.api.knowledge.managedLibraryRequired": {  };
  "error.api.knowledge.targetSourceEncoding": {  };
  "error.api.knowledge.managedNoteSessionRequired": {  };
  "error.api.knowledge.exactResourceVersionUnavailable": {  };
  "error.api.knowledge.targetAddressUnavailable": {  };
  "error.api.knowledge.currentPreviewRequired": {  };
  "error.api.knowledge.sharedSuggestionOriginMissing": {  };
  "error.api.knowledge.sharedSuggestionVersionChanged": {  };
  "error.api.knowledge.sharedSettingsUnavailable": {  };
  "error.api.knowledge.sharedSettingsInvalid": {  };
  "error.api.knowledge.sharedSuggestionUnavailable": {  };
  "error.api.knowledge.localFileUrlUnavailable": {  };
  "error.api.knowledge.localFileUrlInvalid": {  };
  "error.api.knowledge.noteDirectoryMissing": {  };
  "error.api.knowledge.admittedLibraryRequired": {  };
  "error.api.knowledge.bodySnapshotMissing": {  };
  "error.api.knowledge.fieldFactsMissing": {  };
  "error.api.knowledge.noteSourceEncoding": {  };
  "error.api.knowledge.noteIdentityUnadmitted": {  };
  "error.api.knowledge.indexFactEncodingFailed": {  };
  "error.api.knowledge.linkPositionChanged": {  };
  "error.api.knowledge.previewSessionUnavailable": {  };
  "error.api.knowledge.previewBodyMappingInvalid": {  };
  "error.api.knowledge.fieldDefinitionChanged": {  };
  "error.api.knowledge.resourceGeometryMismatch": {  };
  "error.api.knowledge.resourceVersionUnadmitted": {  };
  "error.api.knowledge.wholeResourceVersionRequired": {  };
  "error.api.knowledge.resourceGeometryUnavailable": {  };
  "error.api.knowledge.pdfPageInvalid": {  };
  "error.api.knowledge.pdfPageOutsideResource": {  };
  "error.api.knowledge.annotationMediaUnsupported": {  };
  "error.api.knowledge.nativeStyleChanged": {  };
  "error.api.knowledge.citationCompileBasisMismatch": {  };
  "error.api.knowledge.citationDependencyAddressMissing": {  };
  "error.api.knowledge.citationDependenciesUnqualified": {  };
  "error.api.knowledge.citationDependencyOutsideCut": {  };
  "error.api.knowledge.citationDependenciesChanged": {  };
  "error.api.knowledge.styleGeneratedCitationRenameUnsupported": {  };
  "error.api.knowledge.citationCatalogChanged": {  };
  "error.api.knowledge.exactNativeCitationRangeRequired": {  };
  "error.api.knowledge.exactCitationFormRequired": {  };
  "error.api.knowledge.selectedWorkUnavailable": {  };
  "error.api.knowledge.formalPublicationRequired": {  };
  "error.api.knowledge.publicationDataUnavailable": {  };
  "error.api.knowledge.linkTargetUnavailable": {  };
  "error.api.knowledge.explicitLinkTextRequired": {  };
  "error.api.knowledge.exactLinkRangeRequired": {  };
  "error.api.knowledge.linkOccurrenceChanged": {  };
  "error.api.knowledge.linkTargetUnreadable": {  };
  "error.api.knowledge.currentTitleUnavailable": {  };
  "error.api.knowledge.labelMissingOrDuplicate": {  };
  "error.api.knowledge.exactNativeObjectRangeRequired": {  };
  "error.api.knowledge.labelledReferenceFormUnsupported": {  };
  "error.api.knowledge.unknownNativeCitationOperation": {  };
  "error.api.knowledge.savedBodyRequired": {  };
  "error.api.knowledge.previewMustFinish": {  };
  "error.api.knowledge.referenceNumberUnavailable": {  };
  "error.api.knowledge.uniqueNativeOriginUnavailable": {  };
  "error.api.knowledge.targetLabelAmbiguous": {  };
  "error.api.knowledge.numberedReferenceUnavailable": {  };
  "error.api.knowledge.currentCompilationOriginRequired": {  };
  "error.api.knowledge.linkDictionaryChanged": {  };
  "error.api.knowledge.exactLinkPositionRequired": {  };
  "error.api.knowledge.unknownLinkForm": {  };
  "error.api.knowledge.previewCandidateUnavailable": {  };
  "error.api.knowledge.preparedBodyEncoding": {  };
  "error.api.knowledge.selectionOutsideBody": {  };
  "error.api.knowledge.persistentSourceVersionRequired": {  };
  "error.api.knowledge.nonemptyAnnotationRangeRequired": {  };
  "error.api.knowledge.writableBodyInsertionRequired": {  };
  "error.api.knowledge.completeSourceElementUnproved": {  };
  "error.api.knowledge.mediaEvidenceRequired": {  };
  "error.api.knowledge.admittedResourceBytesMissing": {  };
  "error.api.knowledge.currentProofreadResultsRequired": {  };
  "error.api.knowledge.proofreadSelectionBudget": {  };
  "error.api.knowledge.sharedSettingsSnapshotUnavailable": {  };
  "error.api.knowledge.proofreadResultsChanged": {  };
  "error.api.knowledge.proofreadAuthorRangeUnavailable": {  };
  "error.api.knowledge.savedSuggestionRangeRequired": {  };
  "error.api.knowledge.originalDiscussionChanged": {  };
  "error.api.knowledge.discussionStateRequired": {  };
  "error.api.knowledge.suggestionTargetMissing": {  };
  "error.api.knowledge.suggestionWriteUnproved": {  };
  "error.api.knowledge.suggestionBodyChangeMissing": {  };
  "error.api.knowledge.suggestionSidecarChangeMissing": {  };
  "error.api.knowledge.unknownAnnotationOperation": {  };
  "error.api.knowledge.operationNodeNameMissing": {  };
  "error.api.knowledge.movedSessionScopeMismatch": {  };
  "error.api.knowledge.exactNativeLinkRequired": {  };
  "error.api.knowledge.linkRangeChanged": {  };
  "error.api.knowledge.copyLinkRangeOverflow": {  };
  "error.api.knowledge.copyLinkResultOutsideRange": {  };
  "error.api.knowledge.copyLinkAddressMissing": {  };
  "error.api.knowledge.copyLinkTargetMismatch": {  };
  "error.api.knowledge.committedReceiptMissing": {  };
  "error.api.knowledge.wireDigestInvalid": {  };
  "error.api.knowledge.uniqueDraftCompilePositionRequired": {  };
  "error.api.knowledge.frozenCompileInputOutsideLibrary": {  };
  "error.api.knowledge.frozenInputFactsConflict": {  };
  "error.api.knowledge.compileDependencyPositionMissing": {  };
  "error.api.knowledge.templateDependencyUnread": {  };
  "error.api.knowledge.templateDependencyUnavailable": {  };
  "error.api.knowledge.settingsObjectRequired": {  };
  "error.api.knowledge.templateRegistryVersionInvalid": {  };
  "error.api.knowledge.templateRegistryBudget": {  };
  "error.api.knowledge.templateTextParameterRequired": {  };
  "error.api.knowledge.templateBooleanParameterRequired": {  };
  "error.api.knowledge.templateIntegerStringRequired": {  };
  "error.api.knowledge.templateIntegerRange": {  };
  "error.api.knowledge.templateNameBudget": {  };
  "error.api.knowledge.exactTemplateSlotRequired": {  };
  "error.api.knowledge.templateSlotCountLimit": {  };
  "error.api.knowledge.unknownTemplateParameterType": {  };
  "error.api.knowledge.templateUpdateTargetMissing": {  };
  "error.api.knowledge.templateOriginalSourceRequired": {  };
  "error.api.knowledge.templateRegistryCapacity": {  };
  "error.api.knowledge.unknownNativeTemplate": {  };
  "error.api.knowledge.templateParameterRequired": {  };
  "error.api.knowledge.templateTextParameterType": {  };
  "error.api.knowledge.templateRegistrationMissing": {  };
  "error.api.knowledge.templateSourceUnavailable": {  };
  "error.api.knowledge.templateInputSlotMismatch": {  };
  "error.api.knowledge.templateLibraryStyleChanged": {  };
  "error.api.knowledge.templateCoreBasisMissing": {  };
  "error.api.knowledge.templatePlanSourceMissing": {  };
  "error.api.knowledge.templatePlanSourceEncoding": {  };
  "error.api.knowledge.templatePlanOutsideLibrary": {  };
  "error.api.data.schemaConfigurationEncoding": {  };
  "error.api.data.schemaChangedDuringEvaluation": {  };
  "error.api.data.schemaConfigurationBudget": {  };
  "error.api.data.managedLibraryBeforeSchema": {  };
  "error.api.data.exactSchemaBaseChanged": {  };
  "error.api.data.schemaInstallationPlanRequired": {  };
  "error.api.data.projectionIncomplete": {  };
  "error.api.data.selectedFieldNotInstalled": {  };
  "error.api.data.dataEditIncomplete": {  };
  "error.api.data.typeEditIncomplete": {  };
  "error.api.data.sourcePatchBoundaryInvalid": {  };
  "error.api.data.sourcePatchRangeInvalid": {  };
  "error.api.data.trashReadOnly": {  };
  "error.api.data.relationOwnerWorkspaceMissing": {  };
  "error.api.data.periodCreationOutsideScope": {  };
  "error.api.data.periodCompleteScopeRequired": {  };
  "error.api.data.periodAlreadyExists": {  };
  "error.api.data.periodPolicyMissing": {  };
  "error.api.data.calendarProviderUnavailable": {  };
  "error.api.data.zoneProviderUnavailable": {  };
  "error.api.data.periodProviderIdentityMissing": {  };
  "error.api.data.periodSeriesKeyNotStatic": {  };
  "error.api.data.seriesPolicyUnavailable": {  };
  "error.api.data.periodMultiplicityUnknown": {  };
  "error.api.data.periodSubtreeUnavailable": {  };
  "error.api.data.periodSubtreeOutsideCut": {  };
  "error.api.data.subtreeParentMissing": {  };
  "error.api.data.periodPolicyScopeUnsupported": {  };
  "error.api.data.periodFieldMissing": {  };
  "error.api.data.staticPeriodIdentityRequired": {  };
  "error.api.data.uniqueLiveIdentityUnproved": {  };
  "error.api.data.stableNodeLibraryRequired": {  };
  "error.api.data.stableNodeUnavailable": {  };
  "error.api.data.stableNodeAmbiguous": {  };
  "error.api.data.trashReadOnlyRouteRequired": {  };
  "error.api.data.resolvedSourceIdentityChanged": {  };
  "error.api.data.exactTrashRowRequired": {  };
  "error.api.data.uniqueTrashIdentityUnproved": {  };
  "error.api.data.trashOriginalLibraryRequired": {  };
  "error.api.data.trashNodeAbsent": {  };
  "error.api.data.trashNodeAmbiguous": {  };
  "error.api.data.trashRowChanged": {  };
  "error.api.data.trashSourceUnavailable": {  };
  "error.api.data.exactTrashSourceChanged": {  };
  "error.api.data.lifecycleUnsupported": {  };
  "error.api.data.stableScopeUnavailable": {  };
  "error.api.data.stableScopePathMissing": {  };
  "error.api.data.stableScopeChanged": {  };
  "error.api.data.structuredQueryLibraryRequired": {  };
  "error.api.data.queryDirectoryTraversal": {  };
  "error.api.data.queryDirectoryUnavailable": {  };
  "error.api.data.frozenSchemaRoleMissing": {  };
  "error.api.data.frozenSchemaEncoding": {  };
  "error.api.data.unexpectedSnapshotSource": {  };
  "error.api.data.calledOwnerUnavailable": {  };
  "error.api.data.calledOwnerIdentityMissing": {  };
  "error.api.data.calledDefinitionUnadmitted": {  };
  "error.api.data.pinnedDefinitionEncoding": {  };
  "error.api.data.calledSchemaAuthorityMismatch": {  };
  "error.api.data.calledSchemaEncoding": {  };
  "error.api.data.selectedDefinitionUnavailable": {  };
  "error.api.data.lifecycleTagsCaptureRequired": {  };
  "error.api.data.frozenTagsMissing": {  };
  "error.api.data.lifecycleTagsMismatch": {  };
  "error.api.data.frozenTagWorkspaceMissing": {  };
  "error.api.data.definitionClosureDepthBudget": {  };
  "error.api.data.nestedScopeUnavailable": {  };
  "error.api.data.nestedScopePathMissing": {  };
  "error.api.data.queryScopeTraversal": {  };
  "error.api.data.nestedScopeOutsideInventory": {  };
  "error.api.data.lifecycleBaselineMismatch": {  };
  "error.api.data.combinedLifecycleBudget": {  };
  "error.api.data.competingLifecycleNode": {  };
  "error.api.data.lifecycleSourceOutsideLibrary": {  };
  "error.api.data.lifecycleSourceWorldMismatch": {  };
  "error.api.data.queryCancelled": {  };
  "error.api.data.queryRunUnavailable": {  };
  "error.api.data.queryRunLimit": {  };
  "queryPanel.cancelRun": {  };
  "error.api.data.queryEvaluationIncomplete": {  };
  "error.api.data.definitionOwnerUnavailable": {  };
  "error.api.data.definitionOwnerIdentityChanged": {  };
  "error.api.data.definitionOwnerEncoding": {  };
  "error.api.data.definitionOwnerUnadmitted": {  };
  "error.api.data.newDraftDefinitionRequired": {  };
  "error.api.data.admittedOwnerRequired": {  };
  "error.api.data.draftOwnerChanged": {  };
  "error.api.data.existingDefinitionMustBeSaved": {  };
  "error.api.data.explicitSchemaBeforeQuery": {  };
  "error.api.data.currentDefinitionOwnerRequired": {  };
  "error.api.data.draftOwnerIdentityRequired": {  };
  "error.api.data.explicitSchemaBaselineRequired": {  };
  "error.api.data.ownerSnapshotUnavailable": {  };
  "error.api.data.definitionKeyUnadmitted": {  };
  "error.api.data.definitionSchemaChanged": {  };
  "error.api.data.definitionProjectionUnavailable": {  };
  "error.api.data.originalSourceBasisMismatch": {  };
  "error.api.data.originalDefinitionKeyMissing": {  };
  "error.api.data.originalDefinitionMissing": {  };
  "error.api.data.originalSchemaEncoding": {  };
  "error.api.data.originalCommittedSourceMismatch": {  };
  "error.api.data.originalDefinitionNotCommitted": {  };
  "error.api.data.originalDraftOwnerMissing": {  };
  "error.api.data.committedLibraryUnavailable": {  };
  "error.api.data.committedOwnerUnavailable": {  };
  "error.api.data.originalEffectIdentityChanged": {  };
  "error.api.data.ordinaryQueryPermissionMissing": {  };
  "error.api.data.queryOwnerUnadmitted": {  };
  "error.api.data.queryOwnerIdentityUnavailable": {  };
  "error.api.data.querySchemaAuthorityMismatch": {  };
  "error.api.data.retainedQuerySchemaEncoding": {  };
  "error.api.data.originalDraftIdentityRequired": {  };
  "error.api.data.queryBaselineMigrationRequired": {  };
  "error.api.data.retainedDefinitionEncoding": {  };
  "error.api.data.definitionKeyAdmissionMissing": {  };
  "error.api.data.definitionKeyAtRevisionMissing": {  };
  "error.api.data.savedQuerySchemaAuthorityMismatch": {  };
  "error.api.data.savedQueryContractsChanged": {  };
  "error.api.data.temporaryValidationRejected": {  };
  "error.api.embeddedQuery.queryDiscoveryIncomplete": {  };
  "error.api.embeddedQuery.singleQueryProposalRequired": {  };
  "error.api.embeddedOutput.embeddedQueryCountBudget": {  };
  "error.api.embeddedOutput.embeddedQueryOccurrenceUnqualified": {  };
  "error.api.embeddedOutput.embeddedQueryResultMismatch": {  };
  "error.api.embeddedOutput.uniqueEmbeddedOutputPositionRequired": {  };
  "error.api.embeddedOutput.headingQueryTableUnsupported": {  };
  "error.api.embeddedOutput.inlineQueryTableUnsupported": {  };
  "error.api.embeddedOutput.pagedQueryPositionUnproved": {  };
  "error.api.embeddedOutput.customQueryPaginationUnsupported": {  };
  "error.api.embeddedOutput.embeddedPdfInputBudget": {  };
  "error.api.citation.citationOwnerTraversal": {  };
  "error.api.citation.citationOwnerOutsideLibrary": {  };
  "error.api.citation.generatedBibliographyOccupied": {  };
  "error.api.citation.citationWorkspaceRequired": {  };
  "error.api.citation.citationOwnerOutsideCut": {  };
  "error.api.citation.citationDraftIdentityChanged": {  };
  "error.api.citation.citationSchemaRoleUnavailable": {  };
  "error.api.knowledge.invalidField": { field: string };
  "error.api.knowledge.requestIntentJsonInvalid": {  };
  "error.api.knowledge.annotationOptionsJsonInvalid": {  };
  "error.api.knowledge.originalOperationEffectUncertain": { operationId: string };
  "error.api.knowledge.templateSettingsJsonInvalid": {  };
  "error.api.knowledge.templateRegistrationJsonInvalid": {  };
  "error.api.data.captureFieldUnknown": { field: string };
  "error.api.data.captureFieldSuppliedTwice": { field: string };
  "error.api.data.proposalValidationFailed": {  };
  "error.api.embeddedQuery.readOnlySource": {  };
  "error.api.embeddedQuery.draftSourceUnqualified": {  };
  "error.api.embeddedQuery.builderCannotPreserve": {  };
  "error.api.knowledge.resourceIndexBudget": {  };
  "error.api.knowledge.nativeTitleQualificationNeeded": { path: string };
  "error.api.knowledge.nameDictionaryPartial": { path: string };
  "error.api.knowledge.graphIndexPartial": {  };
  "error.api.knowledge.draftOutgoingPartial": {  };
  "error.api.knowledge.draftOutgoingSyntaxPartial": {  };
  "error.api.knowledge.committedSourceChanged": {  };
  "error.api.knowledge.citationPublicationRequired": {  };
  "error.api.knowledge.nativeLinkTitleUnavailable": {  };
  "error.api.data.frozenAdmittedScope": {  };
  "error.api.data.queryIdentityUnavailable": {  };
  "error.api.data.snapshotIdentityChanged": {  };
  "error.api.data.snapshotSourceUnavailable": {  };
  "error.api.data.snapshotSourceEncoding": {  };
  "error.api.data.snapshotIdentityUnqualified": {  };
  "error.api.data.observedSourceChanged": { entityKey: string };
  "error.api.data.nativeProductBudget": {  };
  "error.api.data.nativeProductsUnqualified": {  };
  "error.api.data.nativeCompileFailed": {  };
  "error.api.data.nativeWorkerUnavailable": {  };
  "error.api.data.nativeProductDeadline": {  };
  "error.api.data.nativeEnvironmentUnavailable": {  };
  "error.api.data.nativeDiagnosticsInvalid": {  };
  "error.api.data.nativeProductCoveragePartial": { entityKey: string };
  "error.api.data.admittedSnapshotLabel": {  };
  "error.api.data.definitionKeyUnadmittedReason": {  };
  "error.api.knowledge.citationRenameScopeUnproven": {  };
  "error.api.knowledge.templateNumberInvalid": {  };
  "error.api.knowledge.templateMemberDuplicate": { member: string };
  "error.api.knowledge.proofreadingAnnotationWithReplacement": { excerpt: string; finding: string; original: string; replacement: string };
  "error.api.knowledge.proofreadingAnnotation": { excerpt: string; finding: string };
  "error.api.knowledge.proofreadingAttribution": {  };
  "error.api.knowledge.annotationLocaleInvalid": {  };
  "error.api.knowledge.titleUnconfirmed": {  };
  "error.api.knowledge.citationDisplayBoundary": {  };
  "error.api.citation.workOutsideAuthorizedCut": { key: string };
  "error.api.citation.stableWorkUnavailable": { key: string };
  "error.api.citation.liveWorkUnadmitted": { key: string };
  "error.api.citation.exactWorkOutsideCut": { key: string };
  "error.api.citation.workBytesUnavailable": { key: string };
  "error.api.citation.workSourceEncoding": { key: string };
  "error.api.citation.installedWorkTypeUnavailable": { key: string };
  "error.api.citation.publicationFieldUnavailable": { key: string };
  "error.api.bibliographyImport.publicationFieldsConflict": { conflicts: string };
  "error.api.embeddedOutput.queryRowCountUnrepresentable": {  };
  "error.api.embeddedOutput.frozenRows": { label: string; rows: number };
  "error.api.embeddedOutput.completeCoverage": {  };
  "error.api.embeddedOutput.partialCoverage": {  };
  "error.api.embeddedOutput.currentAtRun": {  };
  "error.api.embeddedOutput.currentnessUnconfirmed": {  };
  "error.api.embeddedOutput.resultLimitReached": {  };
  "error.api.embeddedOutput.aggregateInexact": {  };
  "error.api.embeddedOutput.externalDraftPending": {  };
  "error.api.embeddedOutput.conditionsUnknown": {  };
  "error.api.embeddedOutput.completeEmpty": {  };
  "error.api.embeddedOutput.partialEmpty": {  };
  "error.api.embeddedOutput.selectedStaleRetained": {  };
  "error.api.embeddedOutput.missingFrozenResult": { label: string };
  "error.api.embeddedOutput.missingPagedFrozenResult": { label: string };
  "error.api.embeddedOutput.pagedPartialRetained": {  };
  "error.api.embeddedOutput.pagedStaleRetained": {  };
  "error.api.hostedEmbeddedQuery.definitionReadRequired": {  };
  "error.api.hostedQuery.nativeProductUnavailable": {  };
  "error.api.hostedQuery.projectedResultUnresolved": {  };
  "error.api.hostedReview.annotationDocumentReadOnly": {  };
  "error.api.hostedReview.annotationLocaleRequired": {  };
  "error.api.hostedReview.saveSelectedAnnotationChanges": {  };
  "error.api.hostedReview.saveAcceptedSuggestionTogether": {  };
  "error.api.hostedReview.saveVerifiedProofreadAnnotations": {  };
  "error.api.hostedQuery.productNotSelected": {  };
  "error.api.hostedFields.tagStructureChanged": {  };
  "error.api.hostedLibrary.schemaRoleTitle": {  };
  "error.api.hostedLibrary.settingsRoleTitle": {  };
  "error.api.hostedLibrary.rulesRoleTitle": {  };
  "error.api.hostedLibrary.styleRoleTitle": {  };
  "error.api.hostedLibrary.styleSyntaxWarning": {  };
  "error.api.hostedLibrary.configurationPlanSummary": {  };
  "error.api.hostedContentImport.proposalNotReady": {  };
  "error.api.hostedContentImport.planSummary": {  };
  "error.api.hostedOfficeImport.planSummary": {  };
  "error.api.hostedRecognition.planSummary": {  };
  "error.api.hostedOwnerBackup.recoveryMaterialsSummary": {  };
  "error.api.hostedResourceCollections.importPlanSummary": {  };
  "error.api.hostedStructure.planSummary": {  };
  "error.api.hostedStructure.nativeNoteTemplateTitle": {  };
  "error.api.hostedCitations.publicationFieldsRequired": {  };
  "error.api.hostedCitations.renameCoverageUnproven": {  };
  "error.api.hostedCitations.nativeLinkEditScope": {  };
  "error.api.hostedCitations.displayEvidenceScope": {  };
  "error.export.bibliography.publicationNotRecord": { workKey: string };
  "error.export.bibliography.requiredPublicationMember": { workKey: string; member: string };
  "error.export.bibliography.unsupportedWorkKind": { workKey: string; kind: string };
  "error.export.bibliography.contributorsUnavailable": { workKey: string };
  "error.export.bibliography.contributorAgentUnavailable": { workKey: string; index: number };
  "error.export.bibliography.contributorAgentBranch": { workKey: string; index: number };
  "error.export.bibliography.contributorNameMissing": { workKey: string; index: number };
  "error.export.bibliography.contributorRoleUnknown": { workKey: string; index: number };
  "error.export.bibliography.roleRetainedInExtension": { role: string };
  "error.export.bibliography.contributorRoleNotText": { workKey: string };
  "error.export.bibliography.authorEditorMissing": { workKey: string };
  "error.export.bibliography.standardFieldComparisonUnavailable": { index: number; field: string };
  "error.export.bibliography.malformedRisLine": { line: number };
  "error.export.bibliography.repeatedRisSingleton": { tag: string };
  "error.export.bibliographyImport.malformedDoi": { record: number };
  "error.export.bibliographyImport.publicationShapeInvalid": { record: number };
  "error.export.bibliographyImport.referenceMappingUnavailable": { record: number };
  "error.export.bibliographyImport.paperWorkInvalid": { record: number };
  "error.export.docxImport.originalBytesRetained": { filename: string; mime: string };
  "error.export.docxImport.languageSlotUnmapped": { slot: string; tag: string };
  "error.export.docxImport.languageRegionAmbiguous": { tag: string };
  "error.export.docxImport.languageSubtagsUnmapped": { tag: string };
  "error.export.docxImport.characterLanguageSlotUnknown": { characters: string };
  "error.export.docxImport.languageSlotMissing": { slot: string };
  "error.export.docxImport.languagePropertyUnmapped": { property: string };
  "error.export.docxImport.languageSlotUnused": { slot: string; value: string };
  "error.export.docxImport.languageStyleDuplicate": { style: string };
  "error.export.docxImport.languageInheritanceInvalid": { style: string };
  "error.export.docxImport.languageStyleUnavailable": { style: string };
  "error.export.docxImport.noteIdentityUnavailable": { kind: string; id: string };
  "error.export.docxImport.mathUnmapped": {  };
  "error.export.docxImport.elementPartlySupported": { element: string };
  "error.export.docxImport.blockPartlyMapped": { element: string };
  "error.export.docxImport.noteReferenceMissing": { kind: string; id: string };
  "error.export.docxImport.commentRichContentLoss": { id: string };
  "error.export.docxImport.commentTargetUnmapped": { id: string };
  "error.export.docxMath.requiredArgumentMissing": { element: string; argument: string };
  "error.export.docxMath.childUnsupported": { element: string; child: string };
  "error.export.docxMath.operatorUnsupported": { operator: string };
  "error.export.docxMath.structureUnmapped": { element: string };
  "error.export.docxMath.fontFamilyUnsupported": { family: string };
  "error.export.docxMath.fontStyleUnsupported": { style: string };
  "error.export.docxNotes.numberingLayoutUnmapped": { tag: string };
  "error.export.docxNotes.duplicateIdentity": { kind: string; id: string };
  "error.export.docx.templatePartMissing": { part: string };
  "error.export.docx.headingPatternLoss": { pattern: string };
  "error.export.docx.templateBindingMissing": { tag: string };
  "error.export.docx.lossesDeclined": { codes: string };
  "error.export.docx.controlPositionUnsupported": { tag: string };
  "error.export.docx.controlBindingRetained": { tag: string };
  "error.export.docx.noteBodyUnavailable": { kind: string; id: string };
  "error.export.docx.headingDepthUnsupported": { depth: number };
  "error.export.docx.linkBookmarkUnavailable": { href: string };
  "error.export.docx.linkRouteUnavailable": { href: string };
  "error.export.docx.fontSizeUnmapped": { value: string };
  "error.export.docx.colorUnmapped": { value: string };
  "error.export.docx.styleUnmapped": { property: string; value: string };
  "error.export.docx.imageUnsupported": { mime: string };
  "error.export.nativePackage.bibliographyInvalid": {  };
  "error.export.nativePackage.unsafeMemberPath": { path: string };
  "error.export.nativePackage.memberManifestMismatch": { path: string };
  "error.export.recognition.authorFieldsInvalid": {  };
  "error.export.xlsx.summary": { sheets: number; rows: number; structure: string };
  "error.export.xlsx.workbookPartMissing": { part: string };
  "error.export.xlsx.templateAnchorAmbiguous": { name: string };
  "error.export.xlsx.templateAnchorUnsupported": { name: string };
  "error.knowledge.copy.authoritativeControlMissing": { control: string };
  "error.knowledge.template.parameterRequired": { name: string };
  "error.knowledge.template.parameterWrongType": { name: string };
  "error.export.bibliography.invalidCslJson": {  };
  "error.export.bibliography.invalidBibtex": {  };
  "error.export.bibliography.invalidBibtexRole": { role: string };
  "error.export.docx.invalidXml": {  };
  "error.export.xlsx.invalidXml": {  };
  "error.knowledge.annotations.invalidJson": {  };
  "error.knowledge.annotations.recordNotEditable": {  };
  "error.export.io": {  };
  "error.export.json": {  };
  "error.export.archive": {  };
  "error.export.xml": {  };
  "error.export.nativePackage.tagJson": {  };
  "error.export.nativePackage.manifestJson": {  };
  "error.knowledge.json": {  };
  "error.knowledge.matcher": {  };
  "error.knowledge.proofreading.typoDictionaryMissing": {  };
  "error.knowledge.proofreading.sensitiveDictionaryMissing": {  };
  "error.knowledge.proofreading.suspiciousCharacter": { codepoint: string };
  "error.export.bibliography.currentPublicationNotRecord": {  };
  "error.export.bibliography.importedPublicationNotRecord": {  };
  "error.export.bibliography.recordBudgetExceeded": {  };
  "error.export.bibliography.citationKeyInvalidOrDuplicate": {  };
  "error.export.bibliography.stableWorkAndFrozenBasisRequired": {  };
  "error.export.bibliography.generatedBytesExceeded": {  };
  "error.export.bibliography.issuedDateNotGregorianRepresentable": {  };
  "error.export.bibliography.publicationMemberExtensionOnly": {  };
  "error.export.bibliography.repeatedRoleExtensionOnly": {  };
  "error.export.bibliography.contributorExtensionOnly": {  };
  "error.export.bibliography.contributorDetailsExtensionOnly": {  };
  "error.export.bibliography.identifierSchemeUnavailable": {  };
  "error.export.bibliography.identifierValueUnavailable": {  };
  "error.export.bibliography.identifierDetailsExtensionOnly": {  };
  "error.export.bibliography.publicationKeywordNotText": {  };
  "error.export.bibliography.cslTypeUnsupported": {  };
  "error.export.bibliography.importBytesExceeded": {  };
  "error.export.bibliography.importUtfEightRequired": {  };
  "error.export.bibliography.importRecordsExceeded": {  };
  "error.export.bibliography.cslRecordArrayRequired": {  };
  "error.export.bibliography.cslItemNotRecord": {  };
  "error.export.bibliography.nonTextCslFieldPreserved": {  };
  "error.export.bibliography.cslContributorNotRecord": {  };
  "error.export.bibliography.cslContributorNameUnsupported": {  };
  "error.export.bibliography.additionalCslNamePartsPreserved": {  };
  "error.export.bibliography.cslContributorsOrderedArrayRequired": {  };
  "error.export.bibliography.cslDateUnsupported": {  };
  "error.export.bibliography.cslImpreciseDatePreserved": {  };
  "error.export.bibliography.unmappedCslMembersPreserved": {  };
  "error.export.bibliography.bibtexAbbreviationDuplicate": {  };
  "error.export.bibliography.bibtexFieldDuplicate": {  };
  "error.export.bibliography.bibtexNameAffixesPreserved": {  };
  "error.export.bibliography.bibtexImpreciseDatePreserved": {  };
  "error.export.bibliography.unmappedBibtexFieldsPreserved": {  };
  "error.export.bibliography.bibtexMarkupProjectedAsText": {  };
  "error.export.bibliography.risRecordMissingEndBeforeNext": {  };
  "error.export.bibliography.risRecordStartRequired": {  };
  "error.export.bibliography.risRecordEndRequired": {  };
  "error.export.bibliography.risDatePreservedWithoutDayInference": {  };
  "error.export.bibliography.risExactExtensionDuplicate": {  };
  "error.export.bibliography.unmappedRisTagsPreserved": {  };
  "error.export.bibliography.exactExtensionVersionUnsupported": {  };
  "error.export.bibliography.exactExtensionRecordRequired": {  };
  "error.export.bibliography.exactExtensionIdentityNotReused": {  };
  "error.export.bibliography.exactExtensionInvalid": {  };
  "error.export.bibliography.extensionHexInvalid": {  };
  "error.export.docxImport.headingLevelUnproven": {  };
  "error.export.docxImport.languageStylesExceeded": {  };
  "error.export.docxImport.multipleDefaultStyles": {  };
  "error.export.docxImport.repeatedNoteReferenceIdInvalid": {  };
  "error.export.docxImport.repeatedNoteBodyNotUnique": {  };
  "error.export.docxImport.noteMarkerIdInvalid": {  };
  "error.export.docxImport.noteReviewCrossPartMappingUnavailable": {  };
  "error.export.docxImport.headingNumberingNotFullyMapped": {  };
  "error.export.docxImport.listNumberingNotFullyMapped": {  };
  "error.export.docxImport.paragraphFormatRevisionPreserved": {  };
  "error.export.docxImport.insertionWrapperBoundaryUnproven": {  };
  "error.export.docxImport.commentStartDuplicate": {  };
  "error.export.docxImport.customNoteMarkerUnmapped": {  };
  "error.export.docxImport.noteReferenceBookmarkNotUnique": {  };
  "error.export.docxImport.revisionCrossesLanguageWrappers": {  };
  "error.export.docxImport.structuralRevisionNotExecutable": {  };
  "error.export.docxImport.nestedRevisionNotAutoApplicable": {  };
  "error.export.docxImport.characterFormatRevisionPreserved": {  };
  "error.export.docxImport.linkTargetUnsafeMapping": {  };
  "error.export.docxImport.imageFormatUnsupported": {  };
  "error.export.docxImport.imageLayoutNotFullyMapped": {  };
  "error.export.docxImport.imageRelationshipUnreadable": {  };
  "error.export.docxImport.dynamicFieldSemanticsPreserved": {  };
  "error.export.docxImport.captionPairingAppliedWithFormatLoss": {  };
  "error.export.docxImport.nonLeadingRepeatedHeaderUnmapped": {  };
  "error.export.docxImport.tableStructureNotFullyMapped": {  };
  "error.export.docxImport.operationIdRequired": {  };
  "error.export.docxImport.bodyMissing": {  };
  "error.export.docxImport.nativeSyntaxValidationFailed": {  };
  "error.export.docxImport.emptyBodyInsertionUnproven": {  };
  "error.export.docxImport.commentIdMissing": {  };
  "error.export.docxImport.commentIdDuplicate": {  };
  "error.export.docxImport.commentParagraphIdDuplicate": {  };
  "error.export.docxImport.editableBodyWithLayoutLimits": {  };
  "error.export.docxMath.officeMathObjectRequired": {  };
  "error.export.docxMath.emptyEquationPreserved": {  };
  "error.export.docxMath.equationBytesExceeded": {  };
  "error.export.docxMath.textOutsideMathRun": {  };
  "error.export.docxMath.equationStructureExceeded": {  };
  "error.export.docxMath.multipleMathObjectsNotMerged": {  };
  "error.export.docxMath.commentStartIdMissing": {  };
  "error.export.docxMath.commentEndIdMissing": {  };
  "error.export.docxMath.controlRunPropertiesDuplicate": {  };
  "error.export.docxMath.controlRunPropertiesContainText": {  };
  "error.export.docxMath.controlRunPropertiesUnknownNesting": {  };
  "error.export.docxMath.ordinaryWordRunNotMath": {  };
  "error.export.docxMath.fractionLayoutUnsupported": {  };
  "error.export.docxMath.manualBreakOrAlignmentUnsupported": {  };
  "error.export.docxMath.mathTextUnknownNesting": {  };
  "error.export.docxMath.mathTextControlCharacterUnsupported": {  };
  "error.export.docxMath.matrixRowsOutOfRange": {  };
  "error.export.docxMath.matrixShapeInvalid": {  };
  "error.export.docxMath.delimiterUnsupported": {  };
  "error.export.docxNotes.captionPreviewChanged": {  };
  "error.export.docxNotes.wordBodyMissing": {  };
  "error.export.docxNotes.captionPairingInvalid": {  };
  "error.export.docxPackage.archiveBytesExceeded": {  };
  "error.export.docxPackage.partCountExceeded": {  };
  "error.export.docxPackage.partPathUnsafe": {  };
  "error.export.docxPackage.symbolicLinkForbidden": {  };
  "error.export.docxPackage.budgetOverflow": {  };
  "error.export.docxPackage.expandedBytesExceeded": {  };
  "error.export.docxPackage.activeContentUnsupported": {  };
  "error.export.docxPackage.partExpansionExceeded": {  };
  "error.export.docxPackage.partPathDuplicate": {  };
  "error.export.docxPackage.activeFieldForbidden": {  };
  "error.export.docxPackage.altChunkUnsupported": {  };
  "error.export.docxPackage.mainDocumentPathUnsupported": {  };
  "error.export.docxPackage.contentTypesInvalid": {  };
  "error.export.docxPackage.macroEnabledUnsupported": {  };
  "error.export.docxPackage.commentRelationshipNotUnique": {  };
  "error.export.docxPackage.externalCommentPartForbidden": {  };
  "error.export.docxPackage.commentTargetMissing": {  };
  "error.export.docxPackage.commentPartMissing": {  };
  "error.export.docxPackage.partPathInvalid": {  };
  "error.export.docxPackage.partDirectoryMissing": {  };
  "error.export.docxPackage.relationshipNamespaceRequired": {  };
  "error.export.docxPackage.externalResourceForbidden": {  };
  "error.export.docxPackage.resourceRelationshipUnsafe": {  };
  "error.export.docxReview.commentBudgetExceeded": {  };
  "error.export.docxReview.reviewIdOutOfRange": {  };
  "error.export.docxReview.mathRevisionDiscussionOnly": {  };
  "error.export.docxReview.commentTargetNotUnique": {  };
  "error.export.docxReview.overlappingRevisionCommentOnly": {  };
  "error.export.docxReview.replyParentNotExported": {  };
  "error.export.docxStyles.wordNamespacePrefixRequired": {  };
  "error.export.docxStyles.styleInheritanceCycle": {  };
  "error.export.docxStyles.styleInheritanceTooDeep": {  };
  "error.export.docxXml.utfEightRequired": {  };
  "error.export.docxXml.bytesExceeded": {  };
  "error.export.docxXml.nameInvalid": {  };
  "error.export.docxXml.attributeInvalid": {  };
  "error.export.docxXml.closingTagMismatch": {  };
  "error.export.docxXml.textInvalid": {  };
  "error.export.docxXml.textOutsideRoot": {  };
  "error.export.docxXml.entityInvalid": {  };
  "error.export.docxXml.entityOutsideRoot": {  };
  "error.export.docxXml.cdataInvalid": {  };
  "error.export.docxXml.dtdOrProcessingInstructionForbidden": {  };
  "error.export.docxXml.unclosed": {  };
  "error.export.docxXml.rootMissing": {  };
  "error.export.docxXml.multipleRoots": {  };
  "error.export.docx.successfulFrozenHtmlRequired": {  };
  "error.export.docx.sameCompileProductsRequired": {  };
  "error.export.docx.finalSemanticTreeMissing": {  };
  "error.export.docx.fieldControlCharacterUnsupported": {  };
  "error.export.docx.mainDocumentMissing": {  };
  "error.export.docx.bodyNotBound": {  };
  "error.export.docx.templateBodyMissing": {  };
  "error.export.docx.officeHostValidationPending": {  };
  "error.export.docx.fontsNotEmbedded": {  };
  "error.export.docx.semanticTreeExceeded": {  };
  "error.export.docx.textBudgetExceeded": {  };
  "error.export.docx.displayControlCharacterUnsupported": {  };
  "error.export.docx.headingRoleUnproven": {  };
  "error.export.docx.templateNamespaceUnsupported": {  };
  "error.export.docx.structuralBindingRepeated": {  };
  "error.export.docx.contentControlBodyMissing": {  };
  "error.export.docx.uniqueTitleMissing": {  };
  "error.export.docx.bodyBindingRepeated": {  };
  "error.export.docx.blockBodyControlRequired": {  };
  "error.export.docx.blockQueryControlRequired": {  };
  "error.export.docx.equationAndCaptionNumberingConflict": {  };
  "error.export.docx.customCaptionNumberingUnmapped": {  };
  "error.export.docx.counterPatternMismatch": {  };
  "error.export.docx.captionCounterNotUnique": {  };
  "error.export.docx.templateNoteNumberingCustom": {  };
  "error.export.docx.customNoteNumberingUnmapped": {  };
  "error.export.docx.endnoteLayoutUnmapped": {  };
  "error.export.docx.nestedNoteUnmapped": {  };
  "error.export.docx.noteDefinitionNotUnique": {  };
  "error.export.docx.unsupportedHtmlDescriptionOnly": {  };
  "error.export.docx.displayHeadingRoleMissing": {  };
  "error.export.docx.runInHeadingAfterText": {  };
  "error.export.docx.runInBodyFontUnresolved": {  };
  "error.export.docx.runInHeadingWholeParagraph": {  };
  "error.export.docx.numberReferenceBookmarkNotUnique": {  };
  "error.export.docx.paginationRegionNotEditableEquivalent": {  };
  "error.export.docx.inlineBlockFlattened": {  };
  "error.export.docx.imageFrozenBytesMissing": {  };
  "error.export.docx.imageBytesExceeded": {  };
  "error.export.docx.imageBase64Invalid": {  };
  "error.export.docx.imageDimensionsInvalid": {  };
  "error.export.docx.headingCountOverflow": {  };
  "error.export.docx.headingCounterStateUnproven": {  };
  "error.export.docx.listDepthExceeded": {  };
  "error.export.docx.customListMarkerPreserved": {  };
  "error.export.docx.tableRowsExceeded": {  };
  "error.export.docx.nonLeadingHeaderRepeatUnmapped": {  };
  "error.export.docx.tableSpansOverlap": {  };
  "error.export.docx.tableColumnsExceeded": {  };
  "error.export.docx.tableRowSpanOutOfBounds": {  };
  "error.export.docx.tableSpanInvalid": {  };
  "error.export.docx.tableSpanExceeded": {  };
  "error.export.nativePackage.bibliographyOwnerRequired": {  };
  "error.export.nativePackage.bibliographyMemberOccupied": {  };
  "error.export.nativePackage.bibliographyPackageBudgetExceeded": {  };
  "error.export.nativePackage.bibliographyBytesExceeded": {  };
  "error.export.nativePackage.bibliographyUtfEightRequired": {  };
  "error.export.nativePackage.bibliographyAbbreviationDuplicate": {  };
  "error.export.nativePackage.bibliographyFieldDuplicate": {  };
  "error.export.nativePackage.bibliographyRecordRangeRequired": {  };
  "error.export.nativePackage.memberPathNoncanonical": {  };
  "error.export.nativePackage.formatVersionOrScopeUnsupported": {  };
  "error.export.nativePackage.packageWorkspaceUuidRequired": {  };
  "error.export.nativePackage.packageIncompleteOrMemberBudgetExceeded": {  };
  "error.export.nativePackage.memberPathCollision": {  };
  "error.export.nativePackage.declaredMemberMissing": {  };
  "error.export.nativePackage.identityRevisionUuidRequired": {  };
  "error.export.nativePackage.sourceNodeIdentityMissing": {  };
  "error.export.nativePackage.sourceIdentityPathOrEncodingNoncanonical": {  };
  "error.export.nativePackage.resourceIdentityMissing": {  };
  "error.export.nativePackage.resourceIdentityOrOwnerNoncanonical": {  };
  "error.export.nativePackage.portableConfigPathInvalid": {  };
  "error.export.nativePackage.ownedDocumentPathInvalid": {  };
  "error.export.nativePackage.bibliographyPathOrRoleInvalid": {  };
  "error.export.nativePackage.localStateNotPortable": {  };
  "error.export.nativePackage.ownerOutsidePackage": {  };
  "error.export.nativePackage.nodeOwnershipBoundaryCrossed": {  };
  "error.export.nativePackage.frozenSchemaUnavailable": {  };
  "error.export.nativePackage.fileDirectoryOverlap": {  };
  "error.export.nativePackage.manifestBytesExceeded": {  };
  "error.export.nativePackage.zipTotalBytesExceeded": {  };
  "error.export.nativePackage.zipBytesExceeded": {  };
  "error.export.nativePackage.zipEndRecordMissing": {  };
  "error.export.nativePackage.zipEndRecordTruncated": {  };
  "error.export.nativePackage.classicSingleDiskZipRequired": {  };
  "error.export.nativePackage.declaredZipMemberCountExceeded": {  };
  "error.export.nativePackage.zipMemberCountExceeded": {  };
  "error.export.nativePackage.zipMemberNameUtfEightRequired": {  };
  "error.export.nativePackage.zipMemberUnsupported": {  };
  "error.export.nativePackage.byteCountOverflow": {  };
  "error.export.nativePackage.expandedPackageBytesExceeded": {  };
  "error.export.nativePackage.zipMemberSizeOrChecksumInvalid": {  };
  "error.export.nativePackage.manifestMissing": {  };
  "error.export.recognition.mappedFieldNotInstalled": {  };
  "error.export.recognition.mappedTypeRequired": {  };
  "error.export.recognition.scalarMappingNotApplicable": {  };
  "error.export.recognition.scalarCodecUnsupported": {  };
  "error.export.recognition.fieldShapeUnsupported": {  };
  "error.export.recognition.confirmedValueShapeMismatch": {  };
  "error.export.recognition.inputUnsupported": {  };
  "error.export.recognition.inputReviewOrEvidenceExceeded": {  };
  "error.export.recognition.reviewInvalid": {  };
  "error.export.recognition.originalDigestMismatch": {  };
  "error.export.recognition.newJobRequiredAfterFailure": {  };
  "error.export.recognition.partialAcceptanceRequired": {  };
  "error.export.recognition.confirmedFieldCandidateMissing": {  };
  "error.export.recognition.confirmationSchemeOrKeysInvalid": {  };
  "error.export.recognition.candidateOrManualCorrectionRequired": {  };
  "error.export.recognition.mappedFieldCandidateConflict": {  };
  "error.export.recognition.mappedCodecKindMismatch": {  };
  "error.export.recognition.structureDuplicateOrUnfrozen": {  };
  "error.export.recognition.numberingChoiceUnsupported": {  };
  "error.export.recognition.blockDuplicateOrProvenanceMissing": {  };
  "error.export.recognition.numberingOffsetsInvalidAfterManualEdit": {  };
  "error.export.recognition.numberingContentRangeMissing": {  };
  "error.export.recognition.headingLevelRebuildUnsupported": {  };
  "error.export.recognition.counterProposalRequired": {  };
  "error.export.recognition.counterPatternUnsupported": {  };
  "error.export.recognition.frozenGridCandidateRequired": {  };
  "error.export.recognition.confirmedTableCellsMissing": {  };
  "error.export.recognition.boundedRectangularTableRequired": {  };
  "error.export.recognition.blockKindUnsupported": {  };
  "error.export.recognition.generatedSourceExceeded": {  };
  "error.export.xlsx.queryTotalNotExactComplete": {  };
  "error.export.xlsx.queryFreshnessRetained": {  };
  "error.export.xlsx.fontsNotEmbedded": {  };
  "error.export.xlsx.sheetOrFieldTemplateRequired": {  };
  "error.export.xlsx.sheetNameDuplicate": {  };
  "error.export.xlsx.sheetDimensionsExceeded": {  };
  "error.export.xlsx.queryColumnsNonemptyUniqueRequired": {  };
  "error.export.xlsx.columnOrderIncomplete": {  };
  "error.export.xlsx.cellBudgetExceeded": {  };
  "error.export.xlsx.inputBytesExceeded": {  };
  "error.export.xlsx.nativeValueStructureExceeded": {  };
  "error.export.xlsx.sheetNameInvalid": {  };
  "error.export.xlsx.structureSheetExceeded": {  };
  "error.export.xlsx.integerAsExactText": {  };
  "error.export.xlsx.exactNumericSpellingAsText": {  };
  "error.export.xlsx.temporalValuesAsExactText": {  };
  "error.export.xlsx.nestedValuesAsJson": {  };
  "error.export.xlsx.readableTextLimitExceeded": {  };
  "error.export.xlsx.sheetOutputExceeded": {  };
  "error.export.xlsx.packageBudgetExceeded": {  };
  "error.export.xlsx.templateXmlBoundedUtfEightRequired": {  };
  "error.export.xlsx.templateXmlStructureExceeded": {  };
  "error.export.xlsx.xmlElementNameInvalid": {  };
  "error.export.xlsx.xmlAttributeInvalid": {  };
  "error.export.xlsx.xmlAttributeDuplicate": {  };
  "error.export.xlsx.xmlMultipleRoots": {  };
  "error.export.xlsx.xmlEndUnexpected": {  };
  "error.export.xlsx.xmlTextOutsideRoot": {  };
  "error.export.xlsx.xmlDeclarationsForbidden": {  };
  "error.export.xlsx.xmlUnresolvedEntitiesForbidden": {  };
  "error.export.xlsx.xmlEntityOutsideRoot": {  };
  "error.export.xlsx.xmlVersionUnsupported": {  };
  "error.export.xlsx.xmlEncodingUnsupported": {  };
  "error.export.xlsx.xmlElementUnclosed": {  };
  "error.export.xlsx.xmlRootMissing": {  };
  "error.export.xlsx.templateUploadExceeded": {  };
  "error.export.xlsx.templatePartCountExceeded": {  };
  "error.export.xlsx.templatePartPathUnsafe": {  };
  "error.export.xlsx.activeWorkbookUnsupported": {  };
  "error.export.xlsx.templatePartCaseAmbiguous": {  };
  "error.export.xlsx.templatePartSizeExceeded": {  };
  "error.export.xlsx.templateDecompressionExceeded": {  };
  "error.export.xlsx.templatePartDuplicate": {  };
  "error.export.xlsx.relationshipNamespaceOrRootInvalid": {  };
  "error.export.xlsx.relationshipElementUnsupported": {  };
  "error.export.xlsx.externalRelationshipUnsupported": {  };
  "error.export.xlsx.relationshipTargetMissing": {  };
  "error.export.xlsx.relationshipPartMissing": {  };
  "error.export.xlsx.activeFormulaUnsupported": {  };
  "error.export.xlsx.macroContentTypeUnsupported": {  };
  "error.export.xlsx.standardPackageRootRequired": {  };
  "error.export.xlsx.contentTypesNamespaceOrRootInvalid": {  };
  "error.export.xlsx.ordinaryWorkbookContentTypeRequired": {  };
  "error.export.xlsx.relationshipLocationUnsupported": {  };
  "error.export.xlsx.relationshipUriUnsupported": {  };
  "error.export.xlsx.relationshipEscapesPackage": {  };
  "error.export.xlsx.relationshipTargetEmpty": {  };
  "error.export.xlsx.workbookRelationshipIdMissing": {  };
  "error.export.xlsx.workbookRelationshipIdDuplicate": {  };
  "error.export.xlsx.transitionalWorkbookRequired": {  };
  "error.export.xlsx.workbookSheetsMissing": {  };
  "error.export.xlsx.workbookSheetsContentUnsupported": {  };
  "error.export.xlsx.sheetNameMissing": {  };
  "error.export.xlsx.sheetIdInvalid": {  };
  "error.export.xlsx.sheetRelationshipMissing": {  };
  "error.export.xlsx.sheetRelationshipUnavailable": {  };
  "error.export.xlsx.nonWorksheetSheetUnsupported": {  };
  "error.export.xlsx.worksheetTargetMissing": {  };
  "error.export.xlsx.workbookSheetsAmbiguous": {  };
  "error.export.xlsx.sheetNameAlreadyExists": {  };
  "error.export.xlsx.sheetIdOverflow": {  };
  "error.export.xlsx.sheetsMissing": {  };
  "error.export.xlsx.prefixedContainerInsertionUnsupported": {  };
  "error.export.xlsx.xmlInvalid": {  };
  "error.export.xlsx.definedNameAbsoluteCellRequired": {  };
  "error.export.xlsx.cellColumnInvalid": {  };
  "error.export.xlsx.uppercaseColumnAddressRequired": {  };
  "error.export.xlsx.definedNameAbsoluteRowRequired": {  };
  "error.export.xlsx.cellRowInvalid": {  };
  "error.export.xlsx.cellAddressOutOfBounds": {  };
  "error.export.xlsx.cellRangeReversed": {  };
  "error.export.xlsx.definedNameReferenceUnsupported": {  };
  "error.export.xlsx.externalOrMultiSheetNameUnsupported": {  };
  "error.export.xlsx.definedNameNameMissing": {  };
  "error.export.xlsx.sheetScopedNameUnsupported": {  };
  "error.export.xlsx.definedNameSheetUnavailable": {  };
  "error.export.xlsx.worksheetPathUnsupported": {  };
  "error.export.xlsx.tableRelationshipMissing": {  };
  "error.export.xlsx.tableRelationshipInvalid": {  };
  "error.export.xlsx.tableTargetMissing": {  };
  "error.export.xlsx.tableNameMissing": {  };
  "error.export.xlsx.tableRangeMissing": {  };
  "error.export.xlsx.queryTableHeaderRequired": {  };
  "error.export.xlsx.tableTotalsRowsInvalid": {  };
  "error.export.xlsx.tableTotalsShapeUnsupported": {  };
  "error.export.xlsx.tableColumnsMissing": {  };
  "error.export.xlsx.calculatedColumnOverwriteForbidden": {  };
  "error.export.xlsx.tableColumnNameMissing": {  };
  "error.export.xlsx.tableWidthMismatch": {  };
  "error.export.xlsx.standardAnchorCountExceeded": {  };
  "error.export.xlsx.anchorCellsExceeded": {  };
  "error.export.xlsx.editableWorksheetKindRequired": {  };
  "error.export.xlsx.protectedAnchorUnsupported": {  };
  "error.export.xlsx.mergeReferenceMissing": {  };
  "error.export.xlsx.anchorOverlapsMerge": {  };
  "error.export.xlsx.explicitCellAddressRequired": {  };
  "error.export.xlsx.anchorContentUnsupported": {  };
  "error.export.xlsx.anchorOverlapsFormulaRange": {  };
  "error.export.xlsx.explicitAnchorMappingRequired": {  };
  "error.export.xlsx.combinedMappingPreallocationExceeded": {  };
  "error.export.xlsx.mappingsOverlap": {  };
  "error.export.xlsx.namedRangeOverlapsTable": {  };
  "error.export.xlsx.typedFieldSingleCellNameRequired": {  };
  "error.export.xlsx.querySheetUnavailable": {  };
  "error.export.xlsx.queryAnchorBoundsExceeded": {  };
  "error.export.xlsx.queryColumnsMismatch": {  };
  "error.export.xlsx.querySheetMappingRequired": {  };
  "error.export.xlsx.combinedMappingCellsExceeded": {  };
  "error.export.xlsx.formulaRecalculationRequested": {  };
  "error.export.xlsx.boundedSlotsPreserveStructure": {  };
  "error.export.xlsx.xmlReplacementsInvalidOrOverlapping": {  };
  "error.export.xlsx.modifiedSheetBytesExceeded": {  };
  "error.export.xlsx.editedRowContentUnsupported": {  };
  "error.export.xlsx.templateCellAddressMissing": {  };
  "error.export.xlsx.rowCellAddressOrderInvalid": {  };
  "error.export.xlsx.sheetDataMissing": {  };
  "error.export.xlsx.prefixedSheetDataInsertionUnsupported": {  };
  "error.export.xlsx.sheetDataContentUnsupported": {  };
  "error.export.xlsx.rowExplicitAddressRequired": {  };
  "error.export.xlsx.rowOrderInvalid": {  };
  "error.export.xlsx.sheetDimensionMissing": {  };
  "error.knowledge.annotations.targetEvidenceInvalid": {  };
  "error.knowledge.annotations.coordinateBasisMismatch": {  };
  "error.knowledge.annotations.formatUnknown": {  };
  "error.knowledge.annotations.annotationsArrayMissing": {  };
  "error.knowledge.annotations.identityOrStateInvalid": {  };
  "error.knowledge.annotations.suggestionStateInvalid": {  };
  "error.knowledge.annotations.replyTargetInvalid": {  };
  "error.knowledge.annotations.replyCycle": {  };
  "error.knowledge.annotations.jsonNumericBytesInvalid": {  };
  "error.knowledge.annotations.jsonNumberNotRetainable": {  };
  "error.knowledge.annotations.jsonNumberNotExactRoundTrip": {  };
  "error.knowledge.annotations.annotationOutsideDocument": {  };
  "error.knowledge.annotations.originalRecordNotEditable": {  };
  "error.knowledge.annotations.storedAnnotationRequired": {  };
  "error.knowledge.annotations.rejectPendingOnly": {  };
  "error.knowledge.annotations.replyParentRequired": {  };
  "error.knowledge.annotations.separateReconfirmationPreviewRequired": {  };
  "error.knowledge.annotations.authoredSourceTargetRequired": {  };
  "error.knowledge.annotations.storedPendingSuggestionRequired": {  };
  "error.knowledge.annotations.reconfirmPendingOnly": {  };
  "error.knowledge.annotations.wholeGraphemeEndpointsRequired": {  };
  "error.knowledge.annotations.invalidTargetNotExecutable": {  };
  "error.knowledge.annotations.annotationMissing": {  };
  "error.knowledge.annotations.suggestionNotPending": {  };
  "error.knowledge.annotations.verifiedSourceSelectionRequired": {  };
  "error.knowledge.annotations.sourceBasisChanged": {  };
  "error.knowledge.annotations.editorProofRequired": {  };
  "error.knowledge.copy.sourceIdentityUnavailable": {  };
  "error.knowledge.copy.sourceNativeIdentityMissing": {  };
  "error.knowledge.copy.savedReferenceOwnerMismatch": {  };
  "error.knowledge.copy.directControlDictionaryRequired": {  };
  "error.knowledge.copy.controlKeyComputed": {  };
  "error.knowledge.copy.controlDictionarySpread": {  };
  "error.knowledge.copy.controlKeyDuplicate": {  };
  "error.knowledge.copy.exactStringControlRequired": {  };
  "error.knowledge.copy.controlSourceRangeMissing": {  };
  "error.knowledge.copy.queryTraversalDepthExceeded": {  };
  "error.knowledge.copy.queryArrayNativeMembersRequired": {  };
  "error.knowledge.copy.queryArraySpread": {  };
  "error.knowledge.copy.queryColumnsPlanMismatch": {  };
  "error.knowledge.copy.queryDefaultDepthExceeded": {  };
  "error.knowledge.copy.queryListDefaultMismatch": {  };
  "error.knowledge.copy.queryDefaultUnionAmbiguous": {  };
  "error.knowledge.copy.queryOrderPlanMismatch": {  };
  "error.knowledge.copy.queryAggregatesPlanMismatch": {  };
  "error.knowledge.copy.queryParametersPlanMismatch": {  };
  "error.knowledge.copy.savedCallOwnerNodeRefRequired": {  };
  "error.knowledge.copy.unionProducerArrayRequired": {  };
  "error.knowledge.copy.producerArraySpread": {  };
  "error.knowledge.copy.unionSourcePlanMismatch": {  };
  "error.knowledge.copy.savedQueryMetadataNotDirect": {  };
  "error.knowledge.copy.savedQueryCallMissing": {  };
  "error.knowledge.copy.savedQueryDictionaryMissing": {  };
  "error.knowledge.copy.applicationKeyDynamic": {  };
  "error.knowledge.copy.applicationDictionarySpread": {  };
  "error.knowledge.copy.applicationKeyDuplicate": {  };
  "error.knowledge.copy.applicationBindingUnproven": {  };
  "error.knowledge.copy.applicationDefinitionUnknownOrComputed": {  };
  "error.knowledge.copy.definitionKeyMissing": {  };
  "error.knowledge.copy.definitionKeyNotLiteral": {  };
  "error.knowledge.copy.definitionKeyInvalidOrDuplicate": {  };
  "error.knowledge.copy.applicationLabelMissing": {  };
  "error.knowledge.copy.applicationLabelInvalidOrDuplicate": {  };
  "error.knowledge.copy.definitionNotClosedSavedQuery": {  };
  "error.knowledge.copy.definitionKeySourceSlotMissing": {  };
  "error.knowledge.copy.resourceCrossVolumeRoundTripUnsupported": {  };
  "error.knowledge.copy.resourcePathAstSlotMissing": {  };
  "error.knowledge.copy.sourceSlotsOverlap": {  };
  "error.knowledge.copy.sourceSlotFrozenBytesMismatch": {  };
  "error.knowledge.copy.rewrittenSourceInvalid": {  };
  "error.knowledge.copy.independentDestinationsRequired": {  };
  "error.knowledge.copy.sourceMappedTwice": {  };
  "error.knowledge.copy.freshNodeIdentityRequired": {  };
  "error.knowledge.copy.tagMappingInvalid": {  };
  "error.knowledge.copy.freshResourceIdentityRequired": {  };
  "error.knowledge.copy.resourceOutsideAuthorizedInventory": {  };
  "error.knowledge.copy.selectedResourceBytesMissing": {  };
  "error.knowledge.copy.freshDefinitionKeysRequired": {  };
  "error.knowledge.copy.freshAnnotationIdsRequired": {  };
  "error.knowledge.copy.sourceEncodingInvalid": {  };
  "error.knowledge.copy.originalSourceOwnerRequired": {  };
  "error.knowledge.copy.sourceInventoryMismatch": {  };
  "error.knowledge.copy.freshNodeMappingMissing": {  };
  "error.knowledge.copy.rootMetadataSlotUnproven": {  };
  "error.knowledge.copy.originalIdOwnerMismatch": {  };
  "error.knowledge.copy.applicationOwnerKeyMappingRequired": {  };
  "error.knowledge.copy.freshDefinitionUuidRequired": {  };
  "error.knowledge.copy.foreignQuerySchemaMappingRequired": {  };
  "error.knowledge.copy.queryTagDefaultMappingRequired": {  };
  "error.knowledge.copy.typedReferenceStringSlotRequired": {  };
  "error.knowledge.copy.nodeReferenceUnresolved": {  };
  "error.knowledge.copy.nodeReferenceFragmentForbidden": {  };
  "error.knowledge.copy.foreignTagMappingsRequired": {  };
  "error.knowledge.copy.definitionReferenceSlotsNotStrings": {  };
  "error.knowledge.copy.pinnedRevisionSlotNotString": {  };
  "error.knowledge.copy.currentReferenceHistoricalRevisionUnexplained": {  };
  "error.knowledge.copy.currentReferenceMappingMismatch": {  };
  "error.knowledge.copy.copiedResourceBytesIncomplete": {  };
  "error.knowledge.copy.resourceAbsolutePathRequired": {  };
  "error.knowledge.copy.annotationMappingRequired": {  };
  "error.knowledge.copy.replyClosureIncomplete": {  };
  "error.knowledge.copy.templateIdentityAndTitleRequired": {  };
  "error.knowledge.copy.registeredRevisionNotCurrent": {  };
  "error.knowledge.copy.templateSourceInvalid": {  };
  "error.knowledge.copy.parameterSlotsInvalid": {  };
  "error.knowledge.copy.parameterControlRewriteForbidden": {  };
  "error.knowledge.copy.parameterLiteralSlotRequired": {  };
  "error.knowledge.copy.parameterDefaultTypeMismatch": {  };
  "error.knowledge.copy.parameterSlotsOverlap": {  };
  "error.knowledge.copy.undeclaredTemplateInput": {  };
  "error.knowledge.sourceEdit.utfEightRangeInvalid": {  };
  "error.knowledge.sourceEdit.sourcePreimageChanged": {  };
  "error.knowledge.sourceEdit.proposedSourceInvalid": {  };
  "error.knowledge.links.percentEscapeMalformed": {  };
  "error.knowledge.links.escapeMalformed": {  };
  "error.knowledge.links.encodedSeparatorForbidden": {  };
  "error.knowledge.links.componentEncodingInvalid": {  };
  "error.knowledge.links.controlsOrBackslashesForbidden": {  };
  "error.knowledge.links.inventoryPathNoncanonical": {  };
  "error.knowledge.links.fragmentSeparatorUnencoded": {  };
  "error.knowledge.links.fullNodeIdentityRequired": {  };
  "error.knowledge.links.uuidRequired": {  };
  "error.knowledge.links.fullResourceIdentityRequired": {  };
  "error.knowledge.links.resourceIdentityInvalid": {  };
  "error.knowledge.links.workspacePathRequired": {  };
  "error.knowledge.links.workspaceAuthorityUnknown": {  };
  "error.knowledge.links.platformFileUrlInvalid": {  };
  "error.knowledge.links.localFileUrlRequired": {  };
  "error.knowledge.links.fileAliasCanonicalizationRequired": {  };
  "error.knowledge.links.fileUrlNotLocalPath": {  };
  "error.knowledge.links.relativePathRequired": {  };
  "error.knowledge.links.relativePathEscapesLibrary": {  };
  "error.knowledge.links.pathComponentEmpty": {  };
  "error.knowledge.links.canonicalFileUrlRequired": {  };
  "error.knowledge.links.localFileUrlNoncanonical": {  };
  "error.knowledge.links.relativePathCrossLibraryForbidden": {  };
  "error.knowledge.links.admittedResourceIdentityMissing": {  };
  "error.knowledge.links.canonicalResourceUrlRequired": {  };
  "error.knowledge.links.resourceLocalUrlMissing": {  };
  "error.knowledge.links.resourceWorkspaceIdentityMissing": {  };
  "error.knowledge.links.resourcePathNotQualifiedByRoot": {  };
  "error.knowledge.links.sameLibraryPathsUnqualified": {  };
  "error.knowledge.links.exactAuthoredLinkRequired": {  };
  "error.knowledge.links.targetOrFragmentAmbiguous": {  };
  "error.knowledge.links.resolvedNodeLeftInventory": {  };
  "error.knowledge.links.resolvedResourceLeftInventory": {  };
  "error.knowledge.links.targetIdentityNotAdmitted": {  };
  "error.knowledge.links.convertedTargetMismatch": {  };
  "error.knowledge.links.linkMissingAfterReadback": {  };
  "error.knowledge.links.destinationChangedAfterReadback": {  };
  "error.knowledge.links.explicitSourceEditRequired": {  };
  "error.knowledge.mentions.explicitTargetRequired": {  };
  "error.knowledge.mentions.targetNoLongerAuthorized": {  };
  "error.knowledge.mentions.sourceWriterNotUniqueWholeGrapheme": {  };
  "error.knowledge.mentions.ordinaryTextLeafRequired": {  };
  "error.knowledge.mentions.targetTermChanged": {  };
  "error.knowledge.mentions.nativeLinkBindingUnproven": {  };
  "error.knowledge.processingSettings.versionUnsupported": {  };
  "error.knowledge.processingSettings.localeCodeInvalid": {  };
  "error.knowledge.processingSettings.explicitBoundedSettingsRequired": {  };
  "error.knowledge.processingSettings.dependencyIdentityVersionRequired": {  };
  "error.knowledge.processingSettings.universalScopeConflict": {  };
  "error.knowledge.processingSettings.ruleScopeInvalid": {  };
  "error.knowledge.processingSettings.ruleDependencyIdentityVersionRequired": {  };
  "error.knowledge.proofreading.sharedLexiconProvenanceRequired": {  };
  "error.knowledge.proofreading.schemeUnsupported": {  };
  "error.knowledge.proofreading.rulesOrAllowlistExceeded": {  };
  "error.knowledge.proofreading.ruleDefinitionInvalid": {  };
  "error.knowledge.proofreading.allowlistTermInvalid": {  };
  "error.knowledge.proofreading.exactNonemptySelectionRequired": {  };
  "error.export.bibliographyImport.formatUnsupported": {  };
  "error.export.bibliographyImport.canonicalOperationUuidRequired": {  };
  "error.export.bibliographyImport.importableRecordsMissing": {  };
  "error.export.bibliographyImport.atomicFileCountExceeded": {  };
  "error.export.bibliographyImport.exactPublicationFieldsConflict": {  };
  "error.export.bibliographyImport.paperWorkTypeUnavailable": {  };
  "error.export.bibliographyImport.publicationFieldUnavailable": {  };
  "error.export.bibliographyImport.publicationResourcesInvalid": {  };
  "error.export.bibliographyImport.importedPaperWorkUnqualified": {  };
  "error.export.bibliographyImport.resourcePathCollision": {  };
  "error.export.docx.templateMainDocumentMissing": {  };
  "error.export.docx.editableContentControlOutput": {  };
  "error.export.docx.editableFrozenHtmlOutput": {  };
  "error.export.nativePackage.existingRawFile": {  };
  "error.export.recognition.editableRecognitionWithOriginalRetained": {  };
  "error.export.recoveryBackup.originalManifestMismatch": {  };
  "error.export.xlsx.standardNameAmbiguous": {  };
  "error.export.docxImport.legacyOriginalMetadataInvalid": {  };
  "error.export.docxImport.importOwnerMissing": {  };
  "error.export.docxImport.importResourceManifestMissing": {  };
  "error.export.docxImport.importResourceManifestInvalid": {  };
  "error.export.docxImport.legacyOriginalBudgetOverflow": {  };
  "error.export.docxImport.legacyOriginalUnsafe": {  };
  "error.export.docxImport.legacyOriginalExtensionUnsupported": {  };
  "error.export.docxImport.legacyOriginalResourceOccupied": {  };
  "error.export.docxImport.importResourceCountExceeded": {  };
  "error.export.docxImport.captionPairingUnconfirmed": {  };
  "error.export.docxImport.fieldVisibleResultOnly": {  };
  "error.export.docxNotes.noteRootMismatch": {  };
  "error.export.docxNotes.ordinaryNoteIdInvalid": {  };
  "error.export.docxReview.reviewCompatibilityUpgraded": {  };
  "error.knowledge.copy.includeDependencyMapIncomplete": {  };
  "error.knowledge.copy.functionAliasDestinationMapIncomplete": {  };
  "error.knowledge.copy.indirectCallDestinationUnproven": {  };
  "error.knowledge.copy.computedLinkDestinationUnproven": {  };
  "error.knowledge.copy.resourceFunctionBindingUnproven": {  };
  "error.knowledge.copy.resourceExternalDependencyRetained": {  };
  "error.knowledge.copy.resourceOutsideCopyClosure": {  };
  "error.knowledge.copy.computedResourceDependencyMapIncomplete": {  };
  "error.knowledge.copy.typedReferenceSlotsUnproven": {  };
  "error.knowledge.copy.referenceKindUnknownPreserved": {  };
  "error.knowledge.copy.pinnedReferenceExternalDependencyRetained": {  };
  "error.knowledge.copy.ambiguousOriginalLinkPreserved": {  };
  "error.knowledge.copy.resourceLinkExternalDependencyRetained": {  };
  "error.knowledge.copy.invalidEvidencePreservedWithDiscussion": {  };
  "error.knowledge.copy.historicalDiscussionTargetRetained": {  };
  "error.knowledge.copy.resourceDiscussionTargetRetained": {  };
  "error.knowledge.proofreading.legacyLanguageScopeUnconfirmed": {  };
  "error.knowledge.proofreading.segmentRuleBudgetReached": {  };
  "error.knowledge.proofreading.characterBudgetReached": {  };
  "error.knowledge.proofreading.pairedSymbolsCrossNested": {  };
  "error.knowledge.proofreading.openingSymbolMissing": {  };
  "error.knowledge.proofreading.closingSymbolMissing": {  };
  "error.knowledge.proofreading.resultBudgetReached": {  };
  "error.knowledge.proofreading.segmentDictionaryBudgetReached": {  };
  "error.knowledge.proofreading.inapplicableRulesOrDependencies": {  };
  "error.export.dataQualification": {  };
  "error.export.nativePackageInvalid": {  };
  "error.knowledge.dataQualification": {  };
  "error.knowledge.copy.definitionQualificationFailed": {  };
  "error.knowledge.copy.lossesDeclined": {  };
  "error.knowledge.copy.lossAtPath": { path: string };
  "error.export.nativePackage.versionUnsupported": { version: number };
  "error.export.nativePackage.manifestMembersExceeded": {  };
  "editor.cmFind": {  };
  "editor.cmInvalidPattern": {  };
  "editor.cmReplaceInput": {  };
  "editor.cmNext": {  };
  "editor.cmPrevious": {  };
  "editor.cmAllMatches": {  };
  "editor.cmMatchCase": {  };
  "editor.cmRegexp": {  };
  "editor.cmWholeWord": {  };
  "editor.cmReplaceAction": {  };
  "editor.cmReplaceAll": {  };
  "editor.cmClose": {  };
  "editor.cmGoToLine": {  };
  "editor.cmInvalidLine": {  };
  "editor.cmGo": {  };
  "editor.cmReplacedMatchLine": {  };
  "editor.cmReplacedMatchCount": {  };
  "editor.cmCurrentMatch": {  };
  "editor.cmOnLine": {  };
  "editor.cmSelectionDeleted": {  };
  "contentLanguage.output": {  };
  "contentLanguage.annotation": {  };
  "contentLanguage.help": {  };
  "capture.name": {  };
  "capture.authorTitle": {  };
  "capture.parent": {  };
  "capture.selectTarget": {  };
  "capture.keepClose": {  };
  "capture.advanced": {  };
  "capture.recoveryCurrent": {  };
  "capture.recoveryPending": {  };
  "capture.discardRecovery": {  };
  "capture.discardRecoveryHelp": {  };
  "capture.recoveryFieldAddress": { p0: string; p1: string; p2: string };
  "capture.restoreDraft": {  };
  "capture.newDraft": {  };
  "capture.rawRetained": {  };
  "capture.targetRequired": {  };
  "capture.plain": {  };
  "capture.markup": {  };
  "capture.bodyMode": {  };
  "capture.confirmOriginal": {  };
  "error.api.export.frozenQueryCacheBudget": {  };
  "error.api.sync.pairingIdentityMismatch": {  };
  "error.api.sync.adoptionPreviewBudget": {  };
  "error.engine.world.packagesUnavailable": {  };
  "error.engine.world.frozenPackagesUnavailable": {  };
  "error.engine.world.dependencyCountBudget": {  };
  "error.engine.world.dependencyByteBudget": {  };
  "error.engine.world.totalDependencyByteBudget": {  };
  "error.engine.render.nonSolidTextPaint": {  };
  "error.engine.render.tableStrokeUnsupported": {  };
  "error.engine.render.nonSolidTableFill": {  };
  "error.engine.render.dynamicListMarker": {  };
  "error.engine.render.htmlElementUnsupported": { tag: string };
  "engine.style.label.bodyFont": {  };
  "engine.style.label.bodySize": {  };
  "engine.style.label.layoutLanguage": {  };
  "engine.style.label.layoutRegion": {  };
  "engine.style.label.codeFont": {  };
  "engine.style.label.paragraphLeading": {  };
  "engine.style.label.tableStroke": {  };
  "error.data.embeddedQuery.queryNativeWriterNotUnique": {  };
  "error.data.embeddedQuery.unknownQueryArrangement": {  };
  "error.data.embeddedQuery.adjacentQueryAbsent": {  };
  "error.data.embeddedQuery.adjacentQueryWriterNotUnique": {  };
  "error.data.embeddedQuery.authorContentBlocksQueryMove": {  };
  "error.data.embeddedQuery.queryOccurrenceNotDirectDefinition": {  };
  "error.data.embeddedQuery.duplicateQueryKeyBlocksWriter": {  };
  "error.data.embeddedQuery.queryOccurrenceBasisExpired": {  };
  "error.data.embeddedQuery.querySourceWriterUnavailable": {  };
  "error.data.embeddedQuery.querySourceProposalExceedsBudget": {  };
  "error.data.embeddedQuery.queryCannotRoundTripBasicBuilder": {  };
  "error.data.embeddedQuery.queryCarrierAstLocationLost": {  };
  "error.data.embeddedQuery.queryCarrierArgumentAmbiguous": {  };
  "error.data.embeddedQuery.queryCarrierComputed": {  };
  "error.data.embeddedQuery.queryBuilderCannotPreserveChangedValueSource": {  };
  "error.data.embeddedQuery.queryBuilderNativeReadbackFailed": {  };
  "error.data.embeddedQuery.queryBuilderPlanReadbackMismatch": {  };
  "error.data.narrow.narrowFieldProfileUnavailable": {  };
  "error.data.narrow.selectedFieldConstraintRejectedProposal": {  };
  "error.data.native.nativeWriterOutputBudgetExceeded": {  };
  "error.data.native.integerOutsideI64": {  };
  "error.data.native.invalidFloat": {  };
  "error.data.native.nonfiniteFloat": {  };
  "error.data.native.decimalOutsideNativeRange": {  };
  "error.data.native.invalidCivilDate": {  };
  "error.data.native.invalidCivilTime": {  };
  "error.data.native.invalidLocalDatetime": {  };
  "error.data.native.invalidIntegerSeconds": {  };
  "error.data.native.duplicateRecordMember": {  };
  "error.data.native.nativeValueTraversalBudgetExceeded": {  };
  "error.data.native.nativeValueByteOrNodeBudgetExceeded": {  };
  "error.data.native.nativeExpressionByteBudgetExceeded": {  };
  "error.data.native.invalidTypstSyntax": {  };
  "error.data.native.nativeExpressionMissing": {  };
  "error.data.native.nativeExpressionUndecodable": {  };
  "error.data.native.invalidExactDecimal": {  };
  "error.data.native.invalidDecimal": {  };
  "error.data.projection.rootControlUnavailable": {  };
  "error.data.projection.validatorMissing": {  };
  "error.data.projection.resourceNotLive": {  };
  "error.data.projection.structuredSourceByteBudgetExceeded": {  };
  "error.data.projection.directMetadataBindingUnavailableOrAmbiguous": {  };
  "error.data.projection.certifiedAstDeclarationMissing": {  };
  "error.data.projection.rootMetadataRequiresOneDictionary": {  };
  "error.data.projection.rootMetadataNotDirectDictionary": {  };
  "error.data.projection.dynamicDictionaryKey": {  };
  "error.data.projection.rootMetadataSpreadUnsupported": {  };
  "error.data.projection.duplicateDecodedRootKey": {  };
  "error.data.projection.idRequiresDirectLowercaseUuidV4": {  };
  "error.data.projection.typesRequiresDirectArrayAndStrings": {  };
  "error.data.projection.typesRequiresDirectStringArray": {  };
  "error.data.projection.typesContainsNonString": {  };
  "error.data.projection.controlTypesUnqualifiedOrConflicting": {  };
  "error.data.projection.fieldNotContributedByCurrentTypes": {  };
  "error.data.projection.computedOrProviderUnavailableFieldReadOnly": {  };
  "error.data.projection.nativeWriterExactReadbackFailed": {  };
  "error.data.projection.valuePathHasNoExactAuthorExpression": {  };
  "error.data.projection.computedValueOverwriteForbidden": {  };
  "error.data.projection.missingNestedMemberNotWritableSlot": {  };
  "error.data.projection.fieldEditChangedControlAuthority": {  };
  "error.data.projection.fieldPatchNativeValueOrOrderMismatch": {  };
  "error.data.projection.recordBranchRequiresRecordTarget": {  };
  "error.data.projection.structuralEditCannotPreserveUntouchedSlots": {  };
  "error.data.projection.recordMemberReorderRequiresSourceEdit": {  };
  "error.data.projection.unknownAuthorMembersReadOnly": {  };
  "error.data.projection.changedMemberAbsentFromNewBranch": {  };
  "error.data.projection.certifiedMemberSeparatorMissing": {  };
  "error.data.projection.unboundMemberAdditionForbidden": {  };
  "error.data.projection.unboundNestedMemberCreationForbidden": {  };
  "error.data.projection.arrayTransformationWorkBudgetExceeded": {  };
  "error.data.projection.arrayItemPreservationBasisUncertified": {  };
  "error.data.projection.arrayCannotOverwriteOrInventUnknownMembers": {  };
  "error.data.projection.unboundAuthorMemberWriterUnavailable": {  };
  "error.data.projection.nestedSourceMemberMissing": {  };
  "error.data.projection.invalidItemOrdinal": {  };
  "error.data.projection.typedPathSchemaMismatch": {  };
  "error.data.projection.typeCompositionInvalidOrConflicting": {  };
  "error.data.projection.computedTypes": {  };
  "error.data.projection.typeChangeRequiresSameDraftFieldRepair": {  };
  "error.data.projection.typeClosureUnavailable": {  };
  "error.data.projection.coreAllocatedUuidV4Required": {  };
  "error.data.projection.typeCompositionUnavailable": {  };
  "error.data.projection.captureFieldUnbound": { fieldKey: string };
  "error.data.projection.captureFieldSuppliedByKeyAndId": { fieldId: string };
  "error.data.projection.nativeDefaultSourceMissing": {  };
  "error.data.projection.requiredCaptureFieldMissing": { fieldKey: string };
  "error.data.projection.creationTemplateWriterMismatch": {  };
  "error.data.query.authorizedFieldUnavailable": {  };
  "error.data.query.invalidTagStructureWorkspace": {  };
  "error.data.query.typedTagRefRequired": {  };
  "error.data.query.invalidTagRefIdentity": {  };
  "error.data.query.tagRootUnavailableInFrozenQualifiedTree": {  };
  "error.data.query.schemaFieldConflictsWithReservedQueryProduct": {  };
  "error.data.query.celNestingBudgetExceeded": {  };
  "error.data.query.nonfiniteFloatLiteral": {  };
  "error.data.query.uintAndBytesExcluded": {  };
  "error.data.query.unknownCelSymbol": { symbol: string };
  "error.data.query.unknownTypedRecordMember": { memberName: string };
  "error.data.query.listItemTypesDisagree": {  };
  "error.data.query.structValuesExcluded": {  };
  "error.data.query.queryRecordRequiresStringKeys": {  };
  "error.data.query.duplicateCelRecordMember": {  };
  "error.data.query.comprehensionRequiresTypedCollection": {  };
  "error.data.query.fieldRequiresExistingLiteralFieldId": {  };
  "error.data.query.fieldUnavailableInExpressionScope": {  };
  "error.data.query.cellPredicateRequiresDirectField": {  };
  "error.data.query.typedConstructorRequiresLiteralString": {  };
  "error.data.query.tagInSubtreeRequiresTwoTagRefs": {  };
  "error.data.query.tagRootDependsOnRowOrLexicalLocal": {  };
  "error.data.query.tagRootRequiresLiteralOrFrozenParameter": {  };
  "error.data.query.logicalOperandsRequireBool": {  };
  "error.data.query.booleanOperandRequired": {  };
  "error.data.query.conditionalBranchesOrTypesDisagree": {  };
  "error.data.query.implicitScalarNumericDateConversionForbidden": {  };
  "error.data.query.arithmeticTypesDisagree": {  };
  "error.data.query.unaryOperandRequiresNumber": {  };
  "error.data.query.indexArityMismatch": {  };
  "error.data.query.typedRecordIndexRequiresLiteralKey": {  };
  "error.data.query.unknownRecordKey": {  };
  "error.data.query.indexTypeMismatch": {  };
  "error.data.query.inArityMismatch": {  };
  "error.data.query.inOperandTypeMismatch": {  };
  "error.data.query.sizeRequiresStringListOrRecord": {  };
  "error.data.query.stringPredicateRequiresText": {  };
  "error.data.query.recurrenceExpansionInputsRequired": {  };
  "error.data.query.temporalProviderAbsentFromBaseline": {  };
  "error.data.query.temporalProviderRequiresTwoInputs": {  };
  "error.data.query.temporalProviderRequiresOneInput": {  };
  "error.data.query.functionNotRegisteredInCelProfile": { functionName: string };
  "error.data.query.dynamicAndStructSyntaxExcluded": {  };
  "error.data.query.celSourceBudgetExceeded": {  };
  "error.data.query.nonfiniteFloatResult": {  };
  "error.data.query.resultRecordKeyRequiresText": {  };
  "error.data.query.unsupportedCelResultType": {  };
  "error.data.query.invalidTypedQueryConstant": {  };
  "error.data.query.fieldUnresolved": {  };
  "error.data.query.recordRequiresStaticStringKeys": {  };
  "error.data.query.hostBudgetExhausted": {  };
  "error.data.query.tagInSubtreeArityMismatch": {  };
  "error.data.query.tagInSubtreeRequiresTypedTagRefs": {  };
  "error.data.query.frozenTagStructureUnavailable": {  };
  "error.data.query.invalidInputCoverageOrFreshness": {  };
  "error.data.query.unsupportedLifecycleScope": {  };
  "error.data.query.parameterCollidesWithReservedProductOrField": {  };
  "error.data.query.unnestBindingCollidesWithSymbol": {  };
  "error.data.query.unnestRequiresArray": {  };
  "error.data.query.whereRequiresBooleanResult": {  };
  "error.data.query.sortNullPlacementInvalid": {  };
  "error.data.query.sortRequiresDeclaredScalarComparator": {  };
  "error.data.query.unknownAggregate": {  };
  "error.data.query.rowCountAggregateRejectsExpression": {  };
  "error.data.query.aggregateExpressionRequired": {  };
  "error.data.query.sumRequiresIntegerOrExactDecimal": {  };
  "error.data.query.duplicateProjectionColumn": {  };
  "error.data.query.unknownQueryType": {  };
  "error.data.query.identityNotAuthorized": {  };
  "error.data.query.typesNotAuthorized": {  };
  "error.data.query.qualifiedTitleProductUnavailable": {  };
  "error.data.query.qualifiedBodyProductUnavailable": {  };
  "error.data.query.qualifiedHtmlProductUnavailable": {  };
  "error.data.query.qualifiedHtmlHeadingsUnavailable": {  };
  "error.data.query.exactDecimalExpected": {  };
  "error.data.query.instantExpected": {  };
  "error.data.query.unionEqualityRequiresSelectedSchemaBranch": {  };
  "error.data.query.invalidDecimalKey": {  };
  "error.data.query.invalidInstantKey": {  };
  "error.data.query.aggregateInputUndecided": {  };
  "error.data.query.exactDecimalSumTypeMismatch": {  };
  "error.data.query.decimalSumTypeMismatch": {  };
  "error.data.query.aggregateComparatorUnavailable": {  };
  "error.data.query.savedDefinitionSourceIncomplete": {  };
  "error.data.query.savedQueryBindingUnavailable": {  };
  "error.data.query.queryCallMissing": {  };
  "error.data.query.queryDictionaryMissing": {  };
  "error.data.query.savedQueryRequiresDirectNativeDictionary": {  };
  "error.data.query.savedQueryKeyComputed": {  };
  "error.data.query.savedQueryDictionaryComputed": {  };
  "error.data.query.savedQueryKindAndKeyRequireDirectStrings": {  };
  "error.data.query.savedQueryComputed": {  };
  "error.data.query.savedQueryRequiresDictionary": {  };
  "error.data.query.unknownSavedQueryMember": {  };
  "error.data.query.incorrectQueryRole": {  };
  "error.data.query.savedQueryKeyRequiresUuidV4": {  };
  "error.data.query.duplicateSavedQueryKey": {  };
  "error.data.query.schemaBindingMissing": {  };
  "error.data.query.unsupportedSavedQueryBaselineOrProfile": {  };
  "error.data.query.savedScopeLibraryMustBeCurrentOwner": {  };
  "error.data.query.invalidInteger": {  };
  "error.data.query.savedQueryRequiresNativeStructuralValues": {  };
  "error.data.query.definitionRevisionNotRetainedOrAmbiguous": {  };
  "error.data.query.definitionKeyMissingAtRevision": {  };
  "error.data.query.definitionKeyMustRemainCoreReserved": {  };
  "error.data.query.queryLabelRequiresReservedPrefixAndNativeName": {  };
  "error.data.query.savedQueryRequiresExactSchemaProfileBinding": {  };
  "error.data.query.queryLabelConflictsWithDefinition": {  };
  "error.data.query.selectedDefinitionNotCurrentInSource": {  };
  "error.data.query.definitionWriterBindingUnavailable": {  };
  "error.data.query.definitionKeyAlreadyExists": {  };
  "error.data.query.definitionInsertionRequiresQualifiedRoot": {  };
  "error.data.query.savedQueryOfficialAstReadbackFailed": {  };
  "error.data.query.definitionEditInvalidatedRootQualification": {  };
  "error.data.query.queryNumericValuesRequireI64": {  };
  "error.data.definitionPreflight.hostBudgetExhausted": {  };
  "error.data.definitionPreflight.requiredNestedQueryParameterMissing": {  };
  "error.data.definitionPreflight.unknownCalleeParameter": {  };
  "error.data.queryAdvanced.definitionOwnerHistoryMissingOrAmbiguous": {  };
  "error.data.queryAdvanced.definitionRevisionMissingOrAmbiguous": {  };
  "error.data.queryAdvanced.definitionCallExpansionBudgetExhausted": {  };
  "error.data.queryAdvanced.queryRequiresOneProducerNode": {  };
  "error.data.queryAdvanced.definitionCallCycle": {  };
  "error.data.queryAdvanced.parameterNameCollidesOrInvalidIdentifier": {  };
  "error.data.queryAdvanced.requiredParameterMissing": { parameterName: string };
  "error.data.queryAdvanced.unknownQueryParameter": {  };
  "error.data.queryAdvanced.queryPlanExpansionBudgetExhausted": {  };
  "error.data.queryAdvanced.unknownCalleeParameter": {  };
  "error.data.queryAdvanced.savedCallArgumentShapeMismatch": {  };
  "error.data.queryAdvanced.requiredCalleeParameterMissing": {  };
  "error.data.queryAdvanced.savedCallTerminalEditNeedsDefinitionValidation": {  };
  "error.data.queryAdvanced.unionAllTerminalTypesOrColumnsMismatch": {  };
  "error.data.queryAdvanced.unknownRelationOrDirection": {  };
  "error.data.queryAdvanced.queryScopeExpansionBudgetExhausted": {  };
  "error.data.queryAdvanced.unsupportedLifecycleScope": {  };
  "error.data.query.textIndexBudget": {  };
  "error.data.query.textIndexArguments": {  };
  "error.data.query.relativeDatePeriod": {  };
  "error.data.query.relativeDateZone": {  };
  "error.data.query.conditionGroupBudget": {  };
  "error.data.query.conditionGroupArity": {  };
  "error.data.queryAdvanced.celSourceBudgetExceeded": {  };
  "error.data.queryAdvanced.queryProductExpansionBudgetExhausted": {  };
  "error.data.queryAdvanced.queryColumnExpansionBudgetExceeded": {  };
  "error.data.queryAdvanced.literalFieldIdRequired": {  };
  "error.data.queryAdvanced.unknownCanonicalFieldId": {  };
  "error.data.queryAdvanced.queryReadClosureBudgetExceeded": {  };
  "error.data.queryAdvanced.unknownQueryType": {  };
  "error.data.queryAdvanced.unknownRelationId": {  };
  "error.data.queryAdvanced.exactDefinitionBaselineMissing": {  };
  "error.data.queryAdvanced.parameterShapeMismatch": { parameterName: string };
  "error.data.queryAdvanced.tagStructureClosureBudgetExhausted": {  };
  "error.data.queryAdvanced.frozenQualifiedTagStructureUnavailable": {  };
  "error.data.queryAdvanced.tagInSubtreeArityMismatch": {  };
  "error.data.queryAdvanced.tagRootRequiresFrozenTypedParameter": {  };
  "error.data.queryAdvanced.tagRootRequiresFrozenParameterOrLiteral": {  };
  "error.data.queryAdvanced.savedCallArgumentUndecided": {  };
  "error.data.queryAdvanced.definitionSchemaBaselineMissingOrAmbiguous": {  };
  "error.data.queryAdvanced.definitionSchemaRequiresExplicitMigration": {  };
  "error.data.queryAdvanced.hostBudgetExhausted": {  };
  "error.data.queryAdvanced.frozenDirectoryBindingMissing": {  };
  "error.data.queryAdvanced.terminalScopeMustBeInScanBranches": {  };
  "error.data.queryAdvanced.relatedDirectionInvalid": {  };
  "error.data.queryAdvanced.unknownRegisteredRelationId": {  };
  "error.data.queryAdvanced.relatedRequiresDeclaredNodeIdentities": {  };
  "error.data.queryAdvanced.parameterCollidesWithTerminalColumn": {  };
  "error.data.queryAdvanced.sortNullPlacementInvalid": {  };
  "error.data.queryAdvanced.sortRequiresDeclaredScalarComparator": {  };
  "error.data.queryAdvanced.sortInputUndecided": {  };
  "error.data.queryAdvanced.consumedFieldDecoderBudgetExhausted": {  };
  "error.data.queryAdvanced.tagStructureInputUnavailable": {  };
  "error.data.queryAdvanced.temporalExpansionPartial": {  };
  "error.data.queryAdvanced.distinctRequiresTypedEqualityKeys": {  };
  "error.data.queryAdvanced.distinctKeyUndecided": {  };
  "error.data.queryAdvanced.unnestBindingCollidesWithTerminalColumn": {  };
  "error.data.queryAdvanced.unnestRequiresArray": {  };
  "error.data.queryAdvanced.whereRequiresBooleanResult": {  };
  "error.data.queryAdvanced.unknownAggregate": {  };
  "error.data.queryAdvanced.countRejectsExpression": {  };
  "error.data.queryAdvanced.aggregateExpressionRequired": {  };
  "error.data.queryAdvanced.sumRequiresIntegerOrExactDecimal": {  };
  "error.data.queryAdvanced.minMaxRequiresScalarComparator": {  };
  "error.data.queryAdvanced.duplicateGroupColumn": {  };
  "error.data.queryAdvanced.duplicateProjectionColumn": {  };
  "error.data.queryAdvanced.unnestInputUndecided": {  };
  "error.data.queryAdvanced.filterUndecided": {  };
  "error.data.queryAdvanced.groupKeyUndecided": {  };
  "error.data.queryAdvanced.aggregateInputUndecided": {  };
  "error.data.queryAdvanced.invalidSavedInteger": {  };
  "error.data.queryAdvanced.savedQueryRequiresNativeScalars": {  };
  "error.data.queryNativeProducts.finalDocumentTitleProducerUnqualified": {  };
  "error.data.queryNativeProducts.finalHtmlBodyIslandUnsupported": {  };
  "error.data.queryProviders.queryProviderUnavailable": {  };
  "error.data.queryProviders.queryProviderDependencyBudgetExhausted": {  };
  "error.data.recurrence.requiredTextMemberMissing": { memberKey: string };
  "error.data.recurrence.requiredIntegerMemberMissing": { memberKey: string };
  "error.data.recurrence.memberRequiresArray": { memberKey: string };
  "error.data.recurrence.invalidWeekday": {  };
  "error.data.recurrence.exactProviderVersionUnavailable": { providerFamily: string };
  "error.data.recurrence.invalidOccurrenceDate": {  };
  "error.data.recurrence.noncanonicalOccurrenceDate": {  };
  "error.data.recurrence.recurrenceRequiresCompleteDateOrInstant": {  };
  "error.data.recurrence.recurrenceRequiresRecord": {  };
  "error.data.recurrence.invalidRecurrenceFrequency": {  };
  "error.data.recurrence.recurrenceIntervalOutOfRange": {  };
  "error.data.recurrence.recurrenceCountOutOfRange": {  };
  "error.data.recurrence.countAndUntilMutuallyExclusive": {  };
  "error.data.recurrence.invalidRecurrenceSelector": { selectorKey: string };
  "error.data.recurrence.invalidWeekdayOrdinal": {  };
  "error.data.recurrence.weekdayOrdinalRequiresMonthlyOrYearly": {  };
  "error.data.recurrence.invalidWeekStart": {  };
  "error.data.recurrence.explicitFoldAndGapPolicyRequired": {  };
  "error.data.recurrence.exceptionOnsetRequired": {  };
  "error.data.recurrence.duplicateExceptionsForOriginalOnset": {  };
  "error.data.recurrence.recurrenceDateInstantDomainsDisagree": {  };
  "error.data.recurrence.recurrenceRangeRequiresBoundedStart": {  };
  "error.data.recurrence.recurrenceRangeRequiresBoundedExclusiveEnd": {  };
  "error.data.recurrence.recurrenceRangeDomainsDisagree": {  };
  "error.data.recurrence.recurrenceRangeEmptyOrReversed": {  };
  "error.data.recurrence.exceptionRequiresRecord": {  };
  "error.data.recurrence.cancelForbidsReplacementData": {  };
  "error.data.recurrence.replaceRequiresActualChange": {  };
  "error.data.recurrence.invalidExceptionAction": {  };
  "error.data.recurrence.exceptionOnsetReplacementDomainsDisagree": {  };
  "error.data.recurrence.replacementTitleOrNoteRequiresText": {  };
  "error.data.recurrence.invalidReplacementStatus": {  };
  "error.data.recurrence.occurrenceRangeCoverageUnavailable": {  };
  "error.data.recurrence.occurrenceTemplateDomainsDisagree": {  };
  "error.data.recurrence.recurrenceInputByteBudgetExhausted": {  };
  "error.data.recurrence.recurrenceBudgetExhausted": {  };
  "error.data.recurrence.windowRequiresFiniteEndpoint": {  };
  "error.data.recurrence.recurrenceInputsDomainsDisagree": {  };
  "error.data.recurrence.replacementTemplateDomainsDisagree": {  };
  "error.data.recurrence.windowEmptyOrReversed": {  };
  "error.data.recurrence.untilPrecedesDerivedAnchor": {  };
  "error.data.recurrence.unboundedWindowRequiresFiniteTermination": {  };
  "error.data.recurrence.recurrenceProofBudgetExhausted": {  };
  "error.data.recurrence.calendarCoverageExhausted": {  };
  "error.data.recurrence.recurrenceByteBudgetExhausted": {  };
  "error.data.recurrence.exceptionOnsetOutsideBaseAndRdate": {  };
  "error.data.recurrence.recurrenceDecisionBudgetExhausted": {  };
  "error.data.recurrence.recurrenceOccurrenceBudgetExhausted": {  };
  "error.data.recurrence.recurrenceOutputByteBudgetExhausted": {  };
  "error.data.recurrence.recurrenceBudgetRequiresRecord": {  };
  "error.data.recurrence.recurrenceBudgetMemberUnknownOrMissing": {  };
  "error.data.recurrence.negativeRecurrenceBudget": {  };
  "error.data.recurrence.eventExpansionBudgetExhausted": {  };
  "error.data.relations.proposedEdgeCreatesConfiguredCycle": { relationId: string };
  "error.data.relations.targetInventoryAmbiguous": {  };
  "error.data.relations.sourceAssertionCardinalityExceeded": { relationId: string };
  "error.data.relations.newTargetRequiresExactLiveAdmittedNode": { relationId: string };
  "error.data.relations.cycleAdmissionRequiresCompleteAuthorizedGraph": { relationId: string };
  "error.data.schema.schemaInstallationByteBudgetExceeded": {  };
  "error.data.schema.duplicateType": { typeToken: string };
  "error.data.schema.unknownType": { typeToken: string };
  "error.data.schema.valueSemanticMismatch": { valuePath: string; semantic: string };
  "error.data.schema.unknownEnumValue": { valuePath: string };
  "error.data.schema.listCardinalityMismatch": { valuePath: string };
  "error.data.schema.arrayExpected": { valuePath: string };
  "error.data.schema.recordExpected": { valuePath: string };
  "error.data.schema.unionRequiresExactlyOneBranchMember": {  };
  "error.data.schema.unionTagMissing": {  };
  "error.data.schema.unionTagAmbiguous": {  };
  "error.data.schema.unionNativeDomainNoMatch": {  };
  "error.data.schema.unionNativeDomainAmbiguous": {  };
  "error.data.schema.invalidUnionDiscriminator": {  };
  "error.data.schema.unsupportedSchemaVersion": {  };
  "error.data.schema.typeAliasUnresolved": {  };
  "error.data.schema.fieldKeyReserved": {  };
  "error.data.schema.fieldDefaultPolicyRequired": {  };
  "error.data.schema.nativeDefaultSourceRequired": {  };
  "error.data.schema.nativeCreationDefaultInvalidOrUnavailable": {  };
  "error.data.schema.unknownFieldDefaultPolicy": {  };
  "error.data.schema.typeFieldUnresolved": {  };
  "error.data.schema.conflictingTypeMissing": {  };
  "error.data.schema.typeConflictAsymmetric": {  };
  "error.data.schema.typeValidatorReadsOutsideRequiresClosure": {  };
  "error.data.schema.unknownBuiltinImplementation": {  };
  "error.data.schema.builtinAbiMismatch": {  };
  "error.data.schema.invalidProviderBudget": {  };
  "error.data.schema.duplicatePublicTemporalFunctions": {  };
  "error.data.schema.duplicateProviderKeyVersionInFamily": {  };
  "error.data.schema.validatorProviderMissing": {  };
  "error.data.schema.validatorOperationUnregistered": {  };
  "error.data.schema.validationSignatureUnregistered": {  };
  "error.data.schema.relationSourceTypeMissing": {  };
  "error.data.schema.relationFieldNotOwnedBySourceType": {  };
  "error.data.schema.relationFieldMissing": {  };
  "error.data.schema.relationShapeContractMismatch": {  };
  "error.data.schema.relationPolicyOrSymmetricInverseInvalid": {  };
  "error.data.schema.relationTargetTypeIdsRequired": {  };
  "error.data.schema.relationTargetTypeUnresolved": {  };
  "error.data.schema.unknownRelationTargetPolicy": {  };
  "error.data.schema.seriesCalendarProviderMissing": {  };
  "error.data.schema.seriesZoneProviderMissing": {  };
  "error.data.schema.unsupportedSeriesRuleOrProviderFamily": {  };
  "error.data.schema.unknownSeriesKindsOrMultiplicity": {  };
  "error.data.schema.invalidSeriesSubtreeRoot": {  };
  "error.data.schema.unknownSeriesScope": {  };
  "error.data.schema.typeRequiresDepthBudgetExceeded": {  };
  "error.data.schema.typeRequiresCycle": {  };
  "error.data.schema.requiredTypeMissing": {  };
  "error.data.schema.shapeUseDepthBudgetExceeded": {  };
  "error.data.schema.shapeUseCycle": {  };
  "error.data.schema.shapeDefinitionMissing": {  };
  "error.data.schema.unknownScalarCodec": {  };
  "error.data.schema.enumEmpty": {  };
  "error.data.schema.invalidListCardinality": {  };
  "error.data.schema.unknownRecordPolicy": {  };
  "error.data.schema.recordValidatorReadsOutsideLocalShape": {  };
  "error.data.schema.unionVariantsRequired": {  };
  "error.data.schema.memberDiscriminatorVariantCountMismatch": {  };
  "error.data.schema.memberDiscriminatorRequiresRecordVariants": {  };
  "error.data.schema.unionBranchDiscriminatorMustBeRequired": {  };
  "error.data.schema.taggedUnionRequiresRecords": {  };
  "error.data.schema.unionTagMustBeRequiredMember": {  };
  "error.data.schema.unionTagsRequireFixedEnums": {  };
  "error.data.schema.unionTagsOverlapOrNotFixed": {  };
  "error.data.schema.recordPresenceVariantsMalformed": {  };
  "error.data.schema.presenceBranchRequiresRecord": {  };
  "error.data.schema.recordPresenceDiscriminatorOverlaps": {  };
  "error.data.schema.unknownConstraintValidator": {  };
  "error.data.schema.validatorInputSlotsMismatch": {  };
  "error.data.schema.validatorParametersMismatch": {  };
  "error.data.schema.validatorParameterTypesOrRangesMismatch": {  };
  "error.data.schema.unknownValidatorContext": {  };
  "error.data.schema.constraintFieldUnresolved": {  };
  "error.data.schema.schemaMemberPathUnresolved": {  };
  "error.data.schema.unionPathUnresolved": {  };
  "error.data.schema.schemaPathTypeMismatch": {  };
  "error.data.schema.relationAssertionPathUnresolved": {  };
  "error.data.schema.relationPathRequiresExactNodeRefSlot": {  };
  "error.data.schema.providerDataKindMissing": {  };
  "error.data.schema.providerDataKindMismatch": {  };
  "error.data.schema.unknownProviderData": {  };
  "error.data.schema.invalidGregorianCoverage": {  };
  "error.data.schema.unitTableUnitsRequired": {  };
  "error.data.schema.unitDefinitionInvalidOrDuplicate": {  };
  "error.data.schema.providerKeyVersionRequiresExactNonemptyStrings": {  };
  "error.data.schema.calendarTableEpochDateRequired": {  };
  "error.data.schema.calendarTableFiniteYearsRequired": {  };
  "error.data.schema.calendarTableYearRequiresInteger": {  };
  "error.data.schema.calendarTableYearsMustBeConsecutive": {  };
  "error.data.schema.calendarYearOrderedMonthsRequired": {  };
  "error.data.schema.monthNumberMustBePositive": {  };
  "error.data.schema.monthLeapFlagRequiresBoolean": {  };
  "error.data.schema.monthDaysMustBePositive": {  };
  "error.data.schema.duplicateTableMonthNumberAndLeap": {  };
  "error.data.schema.calendarTableCumulativeOverflow": {  };
  "error.data.schema.calendarTableEpochCoverageOverflow": {  };
  "error.data.schema.zoneCoverageStartRequired": {  };
  "error.data.schema.zoneCoverageEndRequired": {  };
  "error.data.schema.zoneCoverageMustBeOrdered": {  };
  "error.data.schema.invalidInitialZoneOffset": {  };
  "error.data.schema.zoneTransitionsRequired": {  };
  "error.data.schema.zoneTransitionInstantRequired": {  };
  "error.data.schema.zoneTransitionsOrderCoverageOrBoundsInvalid": {  };
  "error.data.schema.validatorMissing": {  };
  "error.data.schema.integerOutOfRange": {  };
  "error.data.schema.decimalOutOfRange": {  };
  "error.data.schema.invalidExactDecimal": {  };
  "error.data.schema.customCodeRequiresCustomText": {  };
  "error.data.schema.invalidMonthDay": {  };
  "error.data.schema.unknownUnit": {  };
  "error.data.schema.measurementUnitDimensionMismatch": {  };
  "error.data.schema.negativePrecision": {  };
  "error.data.schema.validationOperationUnavailable": {  };
  "error.data.schema.configurationMembersUnknownOrMissing": {  };
  "error.data.schema.identifierDuplicateOrEmpty": { identifierKind: string };
  "error.data.schema.invalidInteger": {  };
  "error.data.schema.invalidFloat": {  };
  "error.data.schema.invalidDuration": {  };
  "error.data.schema.explicitSameTypeComparatorRequired": {  };
  "error.data.tagForest.tagRegistryUnsupportedOrOversized": {  };
  "error.data.tagForest.tagDeclarationInvalidOrDuplicate": {  };
  "error.data.tagForest.tagParentMissing": {  };
  "error.data.tagForest.tagCannotParentItself": {  };
  "error.data.tagForest.tagParentChainCycle": {  };
  "error.data.tagForest.tagRootUnavailable": {  };
  "error.data.tagForest.tagCandidateUnavailable": {  };
  "error.data.tagRemap.celSourceBudgetExceeded": {  };
  "error.data.tagRemap.celTagRefExactSourceRangeMissing": {  };
  "error.data.tagRemap.celLiteralRangeUnavailableOrAmbiguous": {  };
  "error.data.tagRemap.sourceWorkspaceTagRefImportMappingIncomplete": {  };
  "error.data.temporal.requiredTextMemberMissing": { memberKey: string };
  "error.data.temporal.gregorianYearOutsideInstalledBounds": {  };
  "error.data.temporal.invalidGregorianCivilDate": {  };
  "error.data.temporal.civilDateOverflow": {  };
  "error.data.temporal.periodEndpointOutsideGregorianCoverage": {  };
  "error.data.temporal.nonemptyTextMemberRequired": { memberKey: string };
  "error.data.temporal.seriesPolicyUnavailable": {  };
  "error.data.temporal.periodKindOrRuleConflictsWithPolicy": {  };
  "error.data.temporal.seriesCalendarProviderUnavailable": {  };
  "error.data.temporal.seriesZoneProviderUnavailable": {  };
  "error.data.temporal.periodCalendarZoneKeysConflictWithPolicy": {  };
  "error.data.temporal.periodProviderVersionsUnavailableUnderPolicy": {  };
  "error.data.temporal.calendarPeriodExecutorUnavailable": {  };
  "error.data.temporal.gregorianPeriodKeyRequiresCanonicalAscii": {  };
  "error.data.temporal.invalidDayPeriodKey": {  };
  "error.data.temporal.noncanonicalDayKey": {  };
  "error.data.temporal.isoWeekKeyFormatRequired": {  };
  "error.data.temporal.invalidWeekYear": {  };
  "error.data.temporal.invalidIsoWeek": {  };
  "error.data.temporal.noncanonicalIsoWeekKey": {  };
  "error.data.temporal.invalidIsoWeekIncludingWeek53": {  };
  "error.data.temporal.monthKeyFormatRequired": {  };
  "error.data.temporal.invalidYear": {  };
  "error.data.temporal.invalidMonth": {  };
  "error.data.temporal.noncanonicalMonthKey": {  };
  "error.data.temporal.quarterKeyFormatRequired": {  };
  "error.data.temporal.invalidQuarter": {  };
  "error.data.temporal.noncanonicalQuarterKey": {  };
  "error.data.temporal.invalidYearKey": {  };
  "error.data.temporal.noncanonicalYearKey": {  };
  "error.data.temporal.unknownPeriodKind": {  };
  "error.data.temporal.periodOutsideInstalledCalendarCoverage": {  };
  "error.data.temporal.instantOutsideSupportedBounds": {  };
  "error.data.temporal.instantArithmeticOverflow": {  };
  "error.data.temporal.instantRequiresKnownExplicitOffset": {  };
  "error.data.temporal.instantRequiresRfc3339Separator": {  };
  "error.data.temporal.invalidInstantCivilDate": {  };
  "error.data.temporal.instantDateOutsideGregorianBounds": {  };
  "error.data.temporal.instantOffsetMissing": {  };
  "error.data.temporal.invalidInstantOffset": {  };
  "error.data.temporal.invalidOffsetHour": {  };
  "error.data.temporal.invalidOffsetMinute": {  };
  "error.data.temporal.invalidFractionalSeconds": {  };
  "error.data.temporal.invalidInstantClock": {  };
  "error.data.temporal.invalidInstantClockOrLeapSecond": {  };
  "error.data.temporal.leapSecondsUnsupported": {  };
  "error.data.temporal.instantOverflow": {  };
  "error.data.temporal.invalidCivilDate": {  };
  "error.data.temporal.civilDateOutsideGregorianBounds": {  };
  "error.data.temporal.calendarDateCalendarAbsent": {  };
  "error.data.temporal.calendarDateVersionAbsent": {  };
  "error.data.temporal.calendarDatePrecisionAbsent": {  };
  "error.data.temporal.calendarDateYearAbsent": {  };
  "error.data.temporal.precisionDateComponentTypeMismatch": {  };
  "error.data.temporal.exactCalendarProviderUnavailable": {  };
  "error.data.temporal.precisionMemberMismatch": {  };
  "error.data.temporal.calendarYearOverflow": {  };
  "error.data.temporal.calendarCoverageUnavailable": {  };
  "error.data.temporal.gregorianLeapMonthUnsupported": {  };
  "error.data.temporal.invalidDay": {  };
  "error.data.temporal.calendarTableEpochUnavailable": {  };
  "error.data.temporal.calendarTableUnavailable": {  };
  "error.data.temporal.invalidCalendarTableMonths": {  };
  "error.data.temporal.calendarTableDayOverflow": {  };
  "error.data.temporal.invalidCalendarMonthLength": {  };
  "error.data.temporal.dayOutsideCalendarMonth": {  };
  "error.data.temporal.calendarCoverageOverflow": {  };
  "error.data.temporal.dateOutsideFiniteCalendarCoverage": {  };
  "error.data.temporal.calendarExecutorUnavailable": {  };
  "error.data.temporal.temporalEndpointTypeUnsupported": {  };
  "error.data.temporal.civilInstantMixingRequiresConversion": {  };
  "error.data.temporal.coarseCrossCalendarDayBasisUnavailable": {  };
  "error.data.temporal.mixedPrecisionOrderUndecided": {  };
  "error.data.temporal.intervalRequiresRecord": {  };
  "error.data.temporal.duringAbsentEndpointsUnknown": {  };
  "error.data.temporal.rangeRequiresFiniteEndpoint": {  };
  "error.data.temporal.temporalIntervalEmptyOrReversed": {  };
  "error.data.temporal.intervalEndpointOrderUndecided": {  };
  "error.data.temporal.temporalBoundaryProofUndecided": {  };
  "error.data.temporal.openOrUnknownDurationHasNoImplicitNow": {  };
  "error.data.temporal.durationRequiresEqualGrainOrFullDayBasis": {  };
  "error.data.temporal.temporalDurationDomainsDisagree": {  };
  "error.data.temporal.civilDayOverflowOrInvalidDate": {  };
  "error.data.temporal.nextCivilDayRequiresCompleteDate": {  };
  "error.data.temporal.periodKindConflictsWithSeriesPolicy": {  };
  "error.data.temporal.periodSelectionRequiresFullGregorianDate": {  };
  "error.data.temporal.invalidPeriodSelectionDate": {  };
  "error.data.temporal.noncanonicalPeriodSelectionDate": {  };
  "error.data.temporal.invalidCalendarYear": {  };
  "error.data.temporal.calendarMonthsUnavailable": {  };
  "error.data.temporal.invalidCalendarMonthNumber": {  };
  "error.data.temporal.invalidCalendarMonthLeapFlag": {  };
  "error.data.temporal.calendarTableCoverageUnavailable": {  };
  "error.data.temporal.invalidTablePeriodKey": {  };
  "error.data.temporal.noncanonicalTablePeriodKey": {  };
  "error.data.temporal.tableWeekKeyFormatRequired": {  };
  "error.data.temporal.periodKeyOverflow": {  };
  "error.data.temporal.tableYearKeyFormatRequired": {  };
  "error.data.temporal.invalidTableQuarter": {  };
  "error.data.temporal.quarterKeyOverflow": {  };
  "error.data.temporal.invalidTableMonthOrdinal": {  };
  "error.data.temporal.invalidTableDay": {  };
  "error.data.temporal.tableKeyKindMismatch": {  };
  "error.data.temporal.periodOutsideCalendarTableCoverage": {  };
  "error.data.temporal.periodStepOverflow": {  };
  "error.data.temporal.periodStepCoverageUnavailable": {  };
  "error.data.temporal.invalidTableQuarterStart": {  };
  "error.data.temporal.zoneExecutorUnavailable": {  };
  "error.data.temporal.zoneTableCoverageUnavailable": {  };
  "error.data.temporal.zoneOffsetUnavailable": {  };
  "error.data.temporal.zoneTableTransitionsUnavailable": {  };
  "error.data.temporal.invalidZoneTransition": {  };
  "error.data.temporal.invalidZoneOffset": {  };
  "error.data.temporal.zoneCoverageUnavailable": {  };
  "error.data.temporal.zoneConversionOverflow": {  };
  "error.data.temporal.localGregorianCoverageUnavailable": {  };
  "error.data.temporal.explicitFoldPolicyRequired": {  };
  "error.data.temporal.completeLocalTimeProofCoverageUnavailable": {  };
  "error.data.temporal.periodMidnightInZoneGap": {  };
  "error.data.temporal.exactZoneProviderVersionUnavailable": {  };
  "error.data.temporal.toCivilRequiresExactInstant": {  };
  "error.data.temporal.fractionalLocalTimeNeedsExactRecurrenceContext": {  };
  "error.data.temporal.explicitGapSkipRequired": {  };
  "error.data.temporal.toInstantRequiresNativeLocalDatetime": {  };
  "error.data.temporal.invalidLocalDatetime": {  };
  "error.data.temporal.noncanonicalLocalDatetime": {  };
  "error.data.projection.nameDictionaryControlUnavailable": {  };
  "error.data.projection.installedNameSemanticsUnavailable": { fieldId: string };
  "error.data.projection.unknownNameMembersPreserved": { fieldId: string };
  "error.data.projection.nameFieldStateUnavailable": { fieldId: string; cellState: string };
  "error.data.projection.requiredFieldAbsent": { fieldId: string };
  "error.data.projection.fieldEditMustPreserveQualifiedControls": {  };
  "error.data.projection.selectedFieldIdNotInstalled": {  };
  "error.data.projection.selectedFieldNotContributedByCurrentTypes": {  };
  "error.data.projection.resourceSelectorNotScalarRef": {  };
  "error.data.projection.requiredResourceNotExactLiveAdmittedObject": {  };
  "error.data.projection.resourceMetadataSlotUnavailable": {  };
  "error.data.projection.resourceBelongsToDifferentAuthorOwner": {  };
  "error.data.projection.ownerContextSlotUnavailable": {  };
  "error.data.projection.requiredEventRangeUnavailable": {  };
  "error.data.projection.unsupportedTypeValidatorInvocation": {  };
  "error.data.recurrence.eventInputByteBudgetExhausted": {  };
  "error.data.recurrence.eventTitleNoteOrStatusInvalid": {  };
  "error.data.recurrence.eventOutputByteBudgetExhausted": {  };
  "error.data.relations.exactAuthorOwnerQualificationUnavailable": {  };
  "error.data.relations.graphSourceAssertionUnavailable": {  };
  "error.data.relations.completeAuthorizedGraphConstraintScopeUnavailable": {  };
  "error.data.relations.graphConstraintSourceClosureUnavailableOrOverBudget": {  };
  "error.data.relations.proposedControlProjectionUnavailable": {  };
  "error.data.relations.invalidAuthorField": { relationId: string };
  "error.data.relations.authorFieldUnavailable": { relationId: string };
  "error.data.relations.relationTargetNotRefString": { relationId: string };
  "error.data.relations.selfRelationForbidden": { relationId: string };
  "error.data.relations.targetQualificationUnavailable": { relationId: string };
  "error.data.relations.targetTypeClosureUnavailable": { relationId: string };
  "error.data.relations.targetTypeIncompatible": { relationId: string };
  "error.data.schema.typesConflict": { typeId: string; conflictingTypeId: string };
  "error.data.schema.requiredRecordMemberAbsent": { valuePath: string; memberKey: string };
  "error.data.schema.unknownRecordMember": { valuePath: string; memberKey: string };
  "error.data.schema.requiredCoreFieldOrContextSnapshotMissing": {  };
  "error.data.json.invalid": {  };
  "error.data.native.decoderTraversalBudget": {  };
  "error.data.native.recordKeyDuplicate": {  };
  "error.data.native.expressionComputed": {  };
  "error.data.projection.validationUnavailable": {  };
  "error.data.query.exactComparisonTypeMismatch": { actual: string; expected: string };
  "error.data.query.exactComparisonUnavailable": {  };
  "error.data.query.recordConstructorInvalid": {  };
  "error.data.query.recordKeyTextRequired": {  };
  "error.data.query.hostDiagnosticBudget": {  };
  "error.data.query.hostExecutionUnavailable": {  };
  "error.data.query.executionUnavailable": {  };
  "error.data.query.providerArityMismatch": {  };
  "error.data.query.providerUnavailable": {  };
  "error.data.query.providerDependencyBudget": {  };
  "error.data.query.recurrenceUnavailable": {  };
  "error.data.query.providerResultInvalid": {  };
  "error.data.query.providerResultNotValue": {  };
  "error.data.query.closedExpressionUnavailable": {  };
  "error.data.query.celSyntaxInvalid": {  };
  "error.data.query.functionRegistrationFailed": { function: string };
  "error.data.projection.fieldEditValidationFailed": { field: string; state: string };
  "error.data.projection.typedReferenceClosureIncomplete": {  };
  "error.data.projection.captureFieldValidationFailed": { field: string };
  "error.data.schema.unionValueInvalidAtPath": { path: string };
  "error.data.recurrence.validationUnavailable": {  };
  "error.data.recurrence.overlapInvalid": {  };
  "error.data.recurrence.overlapUnavailable": {  };
  "error.data.recurrence.eventOverlapInvalid": {  };
  "error.data.recurrence.eventOverlapUnavailable": {  };
  "error.data.projection.fieldValueInvalid": { field: string };
  "error.data.projection.fieldValueUnavailable": { field: string };
  "error.data.projection.constraintFieldSelectorRequired": {  };
  "error.data.projection.constraintFieldClosureMissing": {  };
  "error.data.projection.constraintInputNotValue": { field: string };
  "error.data.schema.validatorRejected": { validator: string };
  "error.data.native.expressionUnsupported": {  };
  "error.data.tagRemap.celReadbackFailed": {  };
  "error.data.schema.jsonKeyDuplicate": { key: string };
  "error.data.schema.jsonNumberNonfinite": {  };
  "error.data.projection.unboundRootOutsideTypedClosure": {  };
  "error.data.projection.fieldTypedValueUnavailable": { field: string };
  "error.data.projection.fieldAuthorMembersUnbound": { field: string };
  "error.data.projection.fieldRefClosureComputed": { field: string };
  "error.data.query.noteControlProjectionUnavailable": { entity: string };
  "error.data.query.noteTypeClosureUnavailable": { entity: string };
  "error.data.query.unnestInputUndecided": {  };
  "error.data.query.rowFilterUndecided": { row: string };
  "error.data.query.rowSortInputUndecided": { row: string };
  "error.data.queryAdvanced.relatedSourceProjectionUnavailable": {  };
  "error.data.queryAdvanced.relatedEndpointQualificationUnavailable": {  };
  "error.data.queryAdvanced.relatedAssertionUndecided": {  };
  "error.data.queryAdvanced.relatedEndpointUnavailable": {  };
  "error.data.queryAdvanced.relatedScanCoveragePartial": {  };
  "error.export.lossAtLocation": { location: string };
  "error.export.lossReported": {  };
  "error.export.recoveryBackup.zipBytesExceeded": {  };
  "hostedCitationState.proposalDraftMismatch": {  };
  "hostedCitationState.proposalRangeMissing": {  };
  "hostedCitationState.proposalChangesOutsidePatch": {  };
  "hostedContentImportState.originalBytesInvalid": {  };
  "hostedContentImportState.originalBytesIncomplete": {  };
  "hostedContentImportState.inspectionOriginalMismatch": {  };
  "hostedContentImportState.inspectionFieldConflicts": {  };
  "hostedContentImportState.originalOperationMustBeResolved": {  };
  "hostedContentImportState.fixedTargetUnavailable": {  };
  "hostedContentImportState.inspectExactCurrentOriginal": {  };
  "hostedContentImportState.receiptMismatch": {  };
  "hostedContentImportState.planCommitEligibilityMissing": {  };
  "hostedContentImportState.originalFactsChanged": {  };
  "hostedContentImportState.recoveryUnparseable": {  };
  "hostedContentImportState.originalRequestInvalid": {  };
  "hostedContentImportState.confirmationRequestInvalid": {  };
  "hostedDraftCache.recoveryUnreadable": {  };
  "hostedHistoryState.restoreReceiptMismatch": {  };
  "hostedHistoryState.restoreBasisMissing": {  };
  "hostedLinkState.receiptBasisMismatch": {  };
  "hostedLinkState.draftNotEligible": {  };
  "hostedLinkState.proposalRangeMissing": {  };
  "hostedLinkState.proposalEncodingRangeMismatch": {  };
  "hostedLinkState.proposalChangesOutsideSelection": {  };
  "hostedLibraryState.receiptRoleOrOperationMismatch": {  };
  "hostedLibraryState.originalFactsChanged": {  };
  "hostedLibraryState.previewSourceOrPlanMissing": {  };
  "hostedLibraryState.previewOriginalSourceMismatch": {  };
  "hostedLibraryState.originalControlNotWritable": { p0: string };
  "hostedLibraryState.controlRecoveryInvalid": { p0: string };
  "hostedLibraryState.checkOriginalControlChoice": { p0: string };
  "hostedLibraryState.originalControlNumberInvalid": { p0: string };
  "hostedLibraryState.basisOrOperationUnverified": {  };
  "hostedLibraryState.sourceAndControlsBothChanged": {  };
  "hostedLibraryState.noConfigurationChanges": {  };
  "hostedLibraryState.jsonIncomplete": {  };
  "hostedLibraryState.recoveryUnparseable": {  };
  "hostedLibraryState.recoveryRoleMismatch": {  };
  "hostedMediaImportState.collectionAuthorityMissing": {  };
  "hostedMediaImportState.originalBytesIncomplete": {  };
  "hostedMediaImportState.sizeLimitExceeded": {  };
  "hostedMediaImportState.collectionImportNotPermitted": {  };
  "hostedMediaImportState.originalOperationMustBeResolved": {  };
  "hostedMediaImportState.resourceNameOrBytesIncomplete": {  };
  "hostedMediaImportState.receiptMismatch": {  };
  "hostedMediaImportState.originalFactsChanged": {  };
  "hostedMediaImportState.previewOriginalMissing": {  };
  "hostedMediaImportState.locationReceiptInvalid": {  };
  "hostedMediaImportState.recoveryUnparseable": {  };
  "hostedMediaImportState.originalRequestUnparseable": {  };
  "hostedMediaState.catalogIdentityMissing": {  };
  "hostedMediaState.exactResourceDeliveryMissing": {  };
  "hostedMediaState.metadataUnavailable": {  };
  "hostedMediaState.pixelDimensionsUnavailable": {  };
  "hostedMediaState.pdfPageCoordinatesUnavailable": {  };
  "hostedMediaState.mediaClockIntegerMissing": {  };
  "hostedMediaState.ticketPurposeExpiryDigestMissing": {  };
  "hostedMediaState.readResourceMetadataMismatch": {  };
  "hostedMediaState.chunkTicketMismatch": {  };
  "hostedMediaState.chunkLengthIncomplete": {  };
  "hostedMediaState.stableReferenceRequired": {  };
  "hostedMediaState.linkExactRevisionMismatch": {  };
  "hostedMediaState.resolvedReferenceMismatch": {  };
  "hostedMediaState.exactLinkedLocationUnavailable": {  };
  "hostedMediaState.annotationWriteNotPermitted": {  };
  "hostedMediaState.selectValidExactMediaTarget": {  };
  "hostedMediaState.targetResourceBasisMismatch": {  };
  "hostedRegistryState.selectAuthorizedDirectorySlot": {  };
  "hostedRegistryState.completeTagRegistryUnavailable": {  };
  "hostedRegistryState.originalTagUnavailable": {  };
  "hostedRegistryState.tagRenameUnavailable": {  };
  "hostedRegistryState.parentUnavailableOrDescendant": {  };
  "hostedRegistryState.tagCreationUnavailable": {  };
  "hostedRegistryState.tagMovePermissionMissing": {  };
  "hostedRegistryState.receiptOperationMismatch": {  };
  "hostedRegistryState.originalPlanIdChanged": {  };
  "hostedRegistryState.committedCannotReplay": {  };
  "hostedRegistryState.previewInvalid": {  };
  "hostedRegistryState.parentPreviewInvalid": {  };
  "hostedRegistryState.targetCommittedEligibilityMissing": {  };
  "hostedNavigationState.stableNoteAddressRequired": {  };
  "hostedNavigationState.fragmentEncodingInvalid": {  };
  "hostedNavigationState.fragmentLabelInvalid": {  };
  "hostedNavigationState.targetRecoveryUnreadable": {  };
  "hostedNavigationState.targetSaveUnverified": {  };
  "hostedNavigationState.fragmentReceiptDraftMismatch": {  };
  "hostedNavigationState.labelMainSourceRangeMissing": {  };
  "hostedOfficeState.importInputIncomplete": {  };
  "hostedOfficeState.importFormatOptionsMismatch": {  };
  "hostedOfficeState.captionOriginalIdentityMissing": {  };
  "hostedOfficeState.outputReceiptRequestMismatch": {  };
  "hostedOfficeState.artifactCannotReturnToPending": {  };
  "hostedOfficeState.originalOutputFileChanged": {  };
  "hostedOfficeState.outputArtifactOrLossesMissing": {  };
  "hostedOfficeState.confirmedOutputCannotReplacePrepared": {  };
  "hostedOfficeState.importReceiptMismatch": {  };
  "hostedOfficeState.originalImportPlanChanged": {  };
  "hostedOfficeState.importPlanOrLossesMissing": {  };
  "hostedOfficeState.committedImportCannotReplay": {  };
  "hostedOfficeState.downloadArtifactMismatch": {  };
  "hostedOfficeState.downloadEncodingInvalid": {  };
  "hostedOfficeState.downloadLengthIncomplete": {  };
  "hostedBackupState.receiptMismatch": {  };
  "hostedBackupState.originalFactsChanged": {  };
  "hostedBackupState.artifactUnconfirmed": {  };
  "hostedBackupState.recoveryUnparseable": {  };
  "hostedBackupState.confirmationRequestUnparseable": {  };
  "hostedBackupState.chunkArtifactMismatch": {  };
  "hostedBackupState.chunkMissingOrNoProgress": {  };
  "hostedDefinitionState.exactDraftPatchMissing": {  };
  "hostedDefinitionState.originalOrUtf16Mismatch": {  };
  "hostedDefinitionState.patchProposalMismatch": {  };
  "hostedDefinitionState.receiptIdOrDraftMismatch": {  };
  "hostedDefinitionState.originalReceiptMismatch": {  };
  "hostedQueryState.scopeRecoveryInvalid": {  };
  "hostedQueryState.outerScopeMustStayDefault": {  };
  "hostedQueryState.recycleScopeReadNotPermitted": {  };
  "hostedQueryState.originalDirectoryUnavailable": { p0: string };
  "hostedQueryState.directoryLifecycleMismatch": {  };
  "hostedQueryState.providerRecoveryFingerprintMissing": {  };
  "hostedQueryState.originalChoiceUnavailable": { p0: string; p1: string };
  "hostedQueryState.seriesPolicy": {  };
  "hostedQueryState.resultColumnsOrScopeMissing": {  };
  "hostedQueryState.frozenIdOrColumnsMismatch": {  };
  "hostedQueryState.rowProjectionOrNavigationMissing": {  };
  "hostedDraftState.authorizedIdentityMismatch": {  };
  "hostedDraftState.authorizationVersionInvalid": {  };
  "hostedDraftState.definitionReservationLimit": {  };
  "hostedStructureState.catalogScopeMissing": {  };
  "hostedStructureState.sourceActionEligibilityMissing": {  };
  "hostedStructureState.targetFixedSlotMissing": {  };
  "hostedStructureState.templateDescriptionUnavailable": {  };
  "hostedStructureState.originalOperationMustBeResolved": {  };
  "hostedStructureState.sourceActionNotPermitted": {  };
  "hostedStructureState.selectAuthorizedFixedSlot": {  };
  "hostedStructureState.restoreOriginalRecycleIdRequired": {  };
  "hostedStructureState.propertyOriginalIncomplete": {  };
  "hostedStructureState.typeOrPropertyFormNotPermitted": {  };
  "hostedStructureState.selectAvailableTemplate": {  };
  "hostedStructureState.templateParametersIncompleteJson": {  };
  "hostedStructureState.templateParametersObjectRequired": {  };
  "hostedStructureState.receiptObjectOrIdMismatch": {  };
  "hostedStructureState.originalFactsChanged": {  };
  "hostedStructureState.exactPlanPreviewMissing": {  };
  "hostedStructureState.recoveryUnparseable": {  };
  "hostedStructureState.originalRequestUnrecoverable": {  };
  "hostedStructureState.commitRequestUnrecoverable": {  };
  "captureDraftState.originalEncodingInvalid": {  };
  "captureDraftState.utf16Incomplete": {  };
  "captureDraftState.receiptDraftRevisionMismatch": {  };
  "captureDraftState.originalRequestUnrecoverable": {  };
  "captureDraftState.persistenceUnconfirmed": {  };
  "outputState.noCancellableConversion": {  };
  "outputState.originalOutputPending": {  };
  "outputState.finishOriginalBeforeGenerating": {  };
  "outputState.generationReceiptMismatch": {  };
  "outputState.generationFailedInputRetained": {  };
  "outputState.outputProcessingKeepRequest": {  };
  "outputState.fileStateUnrecognized": {  };
  "outputState.exactFileInformationMissing": {  };
  "outputState.viewExactPreviewFirst": {  };
  "outputState.acceptOutputLossesFirst": {  };
  "outputState.confirmationPreviewMismatch": {  };
  "outputState.confirmSameFileFirst": {  };
  "outputState.downloadBytesMismatch": {  };
  "outputState.bibliographyConflictStatusIncomplete": {  };
  "outputState.originalImportUnconfirmed": {  };
  "outputState.selectOriginalLocationOrCheckResult": {  };
  "outputState.importPreparationFailed": {  };
  "outputState.originalImportProcessing": {  };
  "outputState.importPreviewMismatch": {  };
  "outputState.viewImportPlanFirst": {  };
  "outputState.acceptImportLossesFirst": {  };
  "outputState.importIncomplete": {  };
  "outputState.actualImportReceiptMissing": {  };
  "historyState.timeUnknown": {  };
  "historyState.returnOriginalNote": {  };
  "historyState.restoreWriteNotPermitted": {  };
  "historyState.resolveOriginalSaveFirst": {  };
  "historyState.noteIdentityMismatch": {  };
  "historyState.exactOlderVersionUnavailable": {  };
  "historyState.exactReadOnlySourceMissing": {  };
  "historyState.selectSavedVersion": {  };
  "historyState.savedComparisonBasisUnavailable": {  };
  "historyState.resolveOriginalRestoreFirst": {  };
  "historyState.preparationBasisChanged": {  };
  "historyState.diskAndEditingBasisDiffer": {  };
  "historyState.restoreAlreadySent": {  };
  "historyState.continueSameRestore": {  };
  "historyState.viewRestorePreview": {  };
  "historyState.confirmationBasisChanged": {  };
  "historyState.explicitlyKeepUnsavedDraft": {  };
  "historyState.noRetryableRestore": {  };
  "historyState.committedResultUndeliverable": {  };
  "historyState.restoreReceiptIncomplete": {  };
  "historyState.queryReceiptMismatch": {  };
  "historyState.committedLaterStatusMismatch": {  };
  "historyState.laterReceiptSaveMismatch": {  };
  "historyState.committedSaveReceiptInvalid": {  };
  "historyState.committedReceiptIncomplete": {  };
  "historyState.resultCommitReceiptMismatch": {  };
  "historyState.committedDeliveryUnavailable": { p0: string };
  "historyState.queryOriginalRestoreResult": {  };
  "historyState.completionNotDelivered": {  };
  "historyState.noQueryableRestore": {  };
  "historyState.terminationReceiptMismatch": {  };
  "historyState.terminationUnconfirmed": {  };
  "mediaTargetState.exactResourceRequired": {  };
  "mediaTargetState.exactClockIntegersRequired": {  };
  "mediaTargetState.clockRangeInvalid": {  };
  "mediaTargetState.timeDenominatorInvalid": {  };
  "mediaTargetState.intervalOutsideDuration": {  };
  "mediaTargetState.pdfIndexInvalid": {  };
  "mediaTargetState.dimensionsRectangleRequired": {  };
  "mediaTargetState.rectangleIntegerPixelsRequired": {  };
  "mediaTargetState.rectangleOutsideDimensions": {  };
  "contentsState.authorOrderRecordBudget": {  };
  "contentsState.authorOrderRecordMismatch": {  };
  "originalOperation.requestIdMissing": {  };
  "originalOperation.endedInputRetained": {  };
  "originalOperation.receiptUnconfirmed": {  };
  "originalOperation.awaitingConfirmation": {  };
  "recognitionState.receiptPlanMismatch": {  };
  "recognitionState.recoveryUnconfirmed": {  };
  "recognitionState.currentIdentityUnavailable": {  };
  "recognitionState.originalIdentityUnavailable": {  };
  "recognitionState.responseOriginalMismatch": {  };
  "recognitionState.checkOriginalImportFirst": {  };
  "recognitionState.originalImportUnavailable": {  };
  "recognitionState.finishReviewAndOperationFirst": {  };
  "recognitionState.queryPlanAcceptLossesFirst": {  };
  "recognitionState.originalOperationNotEnded": {  };
  "recoveryTextCache.recordUnreadable": {  };
  "recoveryTextCache.updatedByAnotherPage": {  };
  "sessionState.syncDiskAndLocationChanged": {  };
  "sourceInputOrigin.overlappingIdentity": {  };
  "sourceInputOrigin.saveUnverifiedBaselineFrozen": {  };
  "sourceInputOrigin.saveReceiptMismatch": {  };
  "sourceInputOrigin.recoveryBaselineLengthMismatch": {  };
  "sourceInputOrigin.nativeChangesUnmapped": {  };
  "sourceInputOrigin.originalBaselineRangeInvalid": {  };
  "syncState.adoptionLibraryMismatch": {  };
  "syncState.resolveRetainedOperationFirst": {  };
  "syncState.lookupIdMismatch": {  };
  "syncState.resolveOriginalSyncFirst": {  };
  "syncState.possiblyExecutedCannotReprepare": {  };
  "syncState.prepareResponseMismatch": {  };
  "syncState.responseOtherOperation": {  };
  "syncState.statusPreparationMismatch": {  };
  "syncState.readCheckOriginalPreparation": {  };
  "syncState.receiptPreparationMismatch": {  };
  "syncState.originalMayHaveEffect": {  };
  "syncState.checkOriginalPreparedState": {  };
  "syncState.cancellationResultMismatch": {  };
  "tagNavigationState.recoveryMismatch": {  };
  "tagNavigationState.originalUnconfirmed": { p0: string };
  "tagNavigationState.cancellationReceiptMismatch": {  };
  "tagNavigationState.cancellationPlanStateMissing": {  };
  "tagNavigationState.cancellationUnconfirmed": { p0: string };
  "processingSettingsState.localeCodeFormat": {  };
  "processingSettingsState.languageCountLimit": {  };
  "processingSettingsState.ruleScopeRequired": {  };
  "processingSettingsState.ruleScopeCodeInvalid": {  };
  "processingSettingsState.universalRuleCannotRestrictLocale": {  };
  "processingSettingsState.dependencyIdentityVersionRequired": {  };
  "processingSettingsState.settingsShapeInvalid": {  };
  "processingSettingsState.processingLanguageInvalid": {  };
  "processingSettingsState.oldRuleScopeUnconfirmed": {  };
  "processingSettingsState.universalScope": {  };
  "processingSettingsState.scopeUnknown": {  };
  "processingSettingsState.dependencySuffix": { p0: string };
  "recognitionReview.blockIdentityOrTextInvalid": {  };
  "recognitionReview.suggestedOrderMismatch": {  };
  "recognitionReview.candidateExactValueMissing": {  };
  "recognitionReview.fieldUnknown": {  };
  "recognitionReview.selectCandidateBeforeEditing": {  };
  "recognitionReview.tableCandidateMissing": {  };
  "recognitionReview.tableSourceMissing": {  };
  "recognitionReview.tableTextBlocksShared": {  };
  "recognitionReview.tableBlocksMismatch": {  };
  "recognitionReview.backendScore": { p0: string };
  "recognitionReview.confidenceUnknown": {  };
  "recognitionReview.pageInputRequired": {  };
  "recognitionReview.pageFormatInvalid": {  };
  "recognitionReview.pageRangeInvalid": {  };
  "recognitionReview.duplicatePage": {  };
  "recognitionReview.regionInvalid": {  };
  "authoringAssets.moduleWriteNotPermitted": {  };
  "authoringAssets.moduleOwnerOrAuthorityChanged": {  };
  "authoringAssets.moduleOwnerMissing": {  };
  "authoringAssets.moduleRecoveryOwnerMismatch": {  };
  "authoringPanels.annotationCursorRequired": {  };
  "authoringPanels.annotationBasisChanged": {  };
  "authoringPanels.numberingBasisChanged": {  };
  "authoringPanels.nativeNumberingMapNotReady": {  };
  "authoringPanels.reopenNumberingAfterContextChange": {  };
  "authoringPanels.bodyWriteNotPermitted": {  };
  "authoringPanels.headingProjectionNotReady": {  };
  "authoringPanels.numberingPreviewUnproven": {  };
  "authoringPanels.previewExactNumberingFirst": {  };
  "authoringPanels.personalNumberingIdentityMissing": {  };
  "authoringPanels.personalNumberBadge": { p0: string };
  "authoringPanels.personalNumberAria": { p0: string };
  "endnoteModule.originalRecordUnverifiable": {  };
  "endnoteModule.receiptMismatch": {  };
  "endnoteModule.originalFactsChanged": {  };
  "endnoteModule.ownerOrCollectionMissing": {  };
  "endnoteModule.authorityOrDependencyChanged": {  };
  "endnoteModule.recoveryPersistenceFailed": {  };
  "endnoteModule.retainedOperationBasisMismatch": {  };
  "endnoteModule.originalOperationChecking": {  };
  "endnoteModule.bundledModuleUnverified": {  };
  "endnoteModule.resourceCatalogIncomplete": {  };
  "endnoteModule.locationOwnerAmbiguous": {  };
  "endnoteModule.resourceCoveragePartial": {  };
  "endnoteModule.existingModuleBytesUnverified": {  };
  "endnoteModule.differentContentAtLocation": {  };
  "endnoteModule.originalCheckedResourceUnavailable": {  };
  "endnoteModule.sameNameResourceNotOriginal": {  };
  "endnoteModule.existingModuleReadPermissionMissing": {  };
  "endnoteModule.planNotCommittableOrLossy": {  };
  "endnoteModule.originalInstallNotRegistered": {  };
  "endnoteModule.originalInstallUnconfirmed": {  };
  "endnoteModule.newOperationIdUnavailable": {  };
  "endnoteModule.originalByteDigestMismatch": {  };
  "endnoteModule.bundledVersionChanged": {  };
  "endnoteModule.noCancelledOriginalInstall": {  };
  "endnoteModule.originalNotExplicitlyCancelled": {  };
  "endnoteModule.noRetryableInstall": {  };
  "endnoteModule.originalInputUnverified": {  };
  "endnoteModule.bundledModuleChanged": {  };
  "endnoteModule.explicitEndUnavailable": {  };
  "everydayState.navigationRecordChanged": {  };
  "everydayWriting.writableSessionRequired": {  };
  "everydayWriting.paragraph": {  };
  "everydayWriting.unorderedList": {  };
  "everydayWriting.orderedList": {  };
  "everydayWriting.cursorInsertionDescription": {  };
  "everydayWriting.installedSchemaDescription": {  };
  "everydayWriting.menuBodyBasisChanged": {  };
  "everydayWriting.uniqueRootBlockMissing": {  };
  "everydayWriting.levelOneHeading": {  };
  "everydayWriting.unorderedListItem": {  };
  "everydayWriting.orderedListItem": {  };
  "everydayWriting.convertCurrentBlock": { p0: string };
  "everydayWriting.rootBlockCursorDescription": {  };
  "everydayWriting.moveBlockUp": {  };
  "everydayWriting.moveBlockDown": {  };
  "everydayWriting.moveBlockDescription": {  };
  "everydayWriting.selectRootBlockFirst": {  };
  "fontReadiness.fontApiUnavailable": {  };
  "fontReadiness.manifestTimeout": {  };
  "fontReadiness.manifestInvalid": {  };
  "fontReadiness.manifestReadFailed": { p0: string };
  "fontReadiness.fontParametersUnconfirmed": {  };
  "fontReadiness.fontNotDelivered": { p0: string };
  "fontReadiness.fontAddressMismatch": { p0: string };
  "fontReadiness.webNativeManifestMismatch": { p0: string };
  "fontReadiness.mathTableUnconfirmed": {  };
  "fontReadiness.fontLoadTimeout": { p0: string };
  "fontReadiness.fontNotLoaded": { p0: string };
  "fontReadiness.fontLoadFailed": { p0: string; p1: string };
  "fontReadiness.manifestHttpFailure": { p0: number };
  "mediaSelection.resourceIdentityChanged": {  };
  "mediaSelection.exactPdfPageUnavailable": {  };
  "navigationLayout.preferenceNotPersistent": {  };
  "navigationLayout.restorePanelLayout": {  };
  "navigationLayout.resizeKeyboardHint": {  };
  "navigationLayout.resizeLibraryNavigation": {  };
  "navigationLayout.resizeInspector": {  };
  "navigationLayout.pixelWidth": { p0: string };
  "navigationLayout.collapseNavigation": {  };
  "navigationLayout.showNavigation": {  };
  "noteInputRecovery.title": {  };
  "noteInputRecovery.description": {  };
  "noteInputRecovery.retainedNewInput": {  };
  "noteInputRecovery.restoreForEditing": {  };
  "noteInputRecovery.restoredIndependentInput": {  };
  "noteInputRecovery.copyRetainedInput": {  };
  "noteInputRecovery.selectedUseSystemCopy": {  };
  "noteInputRecovery.copiedInputRetained": {  };
  "noteInputRecovery.retrievedRemoveRecord": {  };
  "numberingPanel.previewOrCompositionPending": {  };
  "numberingPanel.nativeRuleNotLosslesslyEditable": {  };
  "numberingPanel.checkStartLevelExclusions": {  };
  "numberingPanel.cannotPrepareRuleOrInput": {  };
  "numberingPanel.bodyPermissionOrInputChanged": {  };
  "numberingPanel.viewCurrentPreviewFirst": {  };
  "numberingPanel.dialogLabel": {  };
  "numberingPanel.title": {  };
  "numberingPanel.personalVisibility": {  };
  "numberingPanel.followPersonalDefault": {  };
  "numberingPanel.showPersonalNumbers": {  };
  "numberingPanel.hidePersonalNumbers": {  };
  "numberingPanel.showPersonalNumbersByDefault": {  };
  "numberingPanel.documentScheme": {  };
  "numberingPanel.noNumbering": {  };
  "numberingPanel.decimalHierarchy": {  };
  "numberingPanel.chineseHierarchy": {  };
  "numberingPanel.documentStart": {  };
  "numberingPanel.documentMaxLevel": {  };
  "numberingPanel.excludedLabelPlaceholder": {  };
  "numberingPanel.documentExcludedLabels": {  };
  "numberingPanel.finishCompositionFirst": {  };
  "numberingPanel.previewDocumentNumbering": {  };
  "numberingPanel.applyDocumentDraftChange": {  };
  "numberingPanel.appliedToNativeDraft": {  };
  "numberingPanel.inputUnapplied": {  };
  "numberingPanel.noteOrReadPermissionChanged": {  };
  "numberingPanel.endnoteModulePreviewHint": {  };
  "numberingPanel.complexRuleRetained": { p0: string };
  "numberingPanel.unknownRule": {  };
  "numberingPanel.nativeChangePreview": {  };
  "numberingPanel.exactSourceComparison": {  };
  "numberingPanel.personalDisplay": {  };
  "numberingPanel.personalDisplayDescription": {  };
  "numberingPanel.documentNativeOverride": {  };
  "numberingPanel.documentNumberingDescription": {  };
  "pagedPreview.pdfDataInvalid": {  };
  "pagedPreview.pdfDecodeFailed": {  };
  "pagedPreview.pdfUnsupportedOrOversized": {  };
  "pagedPreview.draftPdfAria": {  };
  "pagedPreview.downloadPdf": {  };
  "pagedPreview.openPdfPrint": {  };
  "pagedPreview.openPdfPrintTitle": {  };
  "pagedPreview.viewerPrintHint": {  };
  "pagedPreview.nativeDraftPdfTitle": {  };
  "pagedPreview.compilingNativeDraft": {  };
  "pagedPreview.draftChangedAwaitingResult": {  };
  "pagedPreview.resultStaleAwaitingCurrent": {  };
  "pagedPreview.previewUnavailableDetail": { p0: string };
  "pagedPreview.draftPdfUnavailable": {  };
  "pagedPreview.pageCountInvalid": {  };
  "pagedPreview.nativeDraftPdfRevisionTitle": { p0: number; p1: number };
  "pagedPreview.viewerControlsHint": {  };
  "pagedPreview.basisChangedRecompile": {  };
  "pagedPreview.draftPageSummary": { p0: number };
  "pagedPreview.compilingCurrentDraft": {  };
  "pagedPreview.previewNotReady": {  };
  "relationshipGraphState.treeOrRootUnavailable": {  };
  "sourceStyle.pendingTitle": {  };
  "sourceStyle.currentTitle": {  };
  "sourceStyle.notReadyTitle": {  };
  "tableClipboard.textBudgetExceeded": {  };
  "tableClipboard.textAfterClosingQuote": {  };
  "tableClipboard.cellBudgetExceeded": {  };
  "tableClipboard.quoteUnclosed": {  };
  "tableClipboard.rectangularTableRequired": {  };
  "tableClipboard.htmlBudgetExceeded": {  };
  "tableClipboard.singleNonNestedTableRequired": {  };
  "tableClipboard.contentOutsideTable": {  };
  "tableClipboard.htmlNonTextObjects": {  };
  "tableClipboard.htmlUnsupportedStructure": {  };
  "tableClipboard.htmlEmptyOrOversized": {  };
  "tableClipboard.htmlSpanInvalid": {  };
  "tableClipboard.htmlSpansOverlap": {  };
  "tableClipboard.htmlCellBudgetExceeded": {  };
  "tableClipboard.htmlMissingCells": {  };
  "tableClipboard.htmlFormattingLoss": {  };
  "writingState.nativeMapMissing": {  };
  "writingState.nativeByteUtf16Mismatch": {  };
  "writingState.proposalDraftMismatch": {  };
  "writingState.nativeSelectionInvalid": {  };
  "writingState.nativeTextRangeMismatch": {  };
  "writingState.nativeParagraphBoundaryMismatch": {  };
  "writingState.nativeStructureRangeMismatch": {  };
  "writingState.tableTsvColumnsMismatch": {  };
  "writingState.tableCellLimit": {  };
  "writingState.inputPersistenceUnconfirmed": {  };
  "writingState.sourceChangedCopyBeforeMerge": {  };
  "writingState.noteChangedOldOperationNotOpened": {  };
  "writingState.waitCurrentNativeMap": {  };
  "writingState.noteChangedDuringPreparation": {  };
  "writingState.newInputDuringPreparation": {  };
  "writingState.tableSourceChanged": {  };
  "writingState.readOnlySwitchEditingView": {  };
  "writingState.mapUpdatingUseSource": {  };
  "writingState.draftChangedOldProposalNotApplied": {  };
  "writingState.sharedDraftRejectedNativeResult": {  };
  "writingState.objectChangedOldActionNotRun": {  };
  "writingState.otherStructureChangeBusy": {  };
  "writingState.nativeResultPreviewMismatch": {  };
  "writingState.recoveryProposalDraftMismatch": {  };
  "writingState.sessionClosed": {  };
  "writingState.uniqueNativeTextRangeMissing": {  };
  "writingState.finishTextRegionFirst": {  };
  "writingState.textInputTargetChanged": {  };
  "writingState.compositionPendingTextRetained": {  };
  "writingState.laterInputRetainedStructureChanged": {  };
  "writingState.sourceChangedDuringWriteback": {  };
  "writingState.intermediateInputWrittenLaterRetained": {  };
  "writingState.textEntryExpired": {  };
  "writingState.listItemChanged": {  };
  "writingState.safeBodyInsertionMissing": {  };
  "writingState.selectionSourceUnproven": {  };
  "writingState.selectTextBeforeFormatting": {  };
  "writingState.sessionClosedPendingActionNotApplied": {  };
  "libraryCreation.nativeLocaleParameterUnproven": {  };
  "libraryCreation.nativeLocaleCodeInvalid": {  };
  "libraryCreation.nativeParameterOverlap": {  };
  "libraryCreation.initialStyleUnparseable": {  };
  "libraryCreation.originalResultUnconfirmed": {  };
  "libraryCreation.readInitialStyleOrConfirmOriginal": {  };
  "libraryCreation.newAbsolutePathRequired": {  };
  "libraryCreation.presetQueryUnavailable": {  };
  "libraryCreation.previewCreationFirst": {  };
  "libraryCreation.receiptOperationMismatch": {  };
  "libraryCreation.noOriginalToCheck": {  };
  "libraryCreation.checkAllowedRecoveryAction": {  };
  "libraryCreation.originalCannotEnd": {  };
  "libraryCreation.resultNotChecked": {  };
  "libraryCreation.recoveryOperationMismatch": {  };
  "libraryCreation.otherWindowRetainsOriginal": { p0: string };
  "libraryCreation.dialogLabel": {  };
  "libraryCreation.newLibraryPath": {  };
  "libraryCreation.initialDocumentLanguage": {  };
  "libraryCreation.initialDocumentRegion": {  };
  "libraryCreation.initialRootContent": {  };
  "libraryCreation.rootModeNone": {  };
  "libraryCreation.rootModeBlank": {  };
  "libraryCreation.rootModeQueries": {  };
  "libraryCreation.rootTitle": {  };
  "libraryCreation.selectInitialQueries": {  };
  "libraryCreation.initialQueryAria": { p0: string };
  "libraryCreation.originalChoicesRetainedSuffix": { p0: string };
  "libraryCreation.previewCreation": {  };
  "libraryCreation.checkPathAndLayoutDefaults": {  };
  "libraryCreation.viewOriginalRecovery": {  };
  "libraryCreation.endUnstartedOriginal": {  };
  "libraryCreation.confirmSameCreation": {  };
  "libraryCreation.newRootPreview": { p0: string; p1: string; p2: string };
  "libraryCreation.untitled": {  };
  "libraryCreation.rootIdentityDescription": {  };
  "libraryCreation.initialSchemaDescription": {  };
  "libraryCreation.advancedNativeInitialStyle": {  };
  "libraryCreation.originalOperation": { p0: string };
  "libraryCreation.nativeLocaleDefaultsDescription": {  };
  "libraryCreation.recoveryRecordUnparseable": {  };
  "libraryCreation.originalOperationStatus": { p0: string; p1: string };
  "libraryCreation.keepStateEndOriginal": {  };
  "libraryCreation.verifyOriginalWrittenContents": {  };
  "libraryCreation.continueOnlyMissingParts": {  };
  "libraryCreation.createLibraryDescription": {  };
  "libraryCreation.documentLanguage": {  };
  "libraryCreation.documentRegion": {  };
  "libraryTrash.restoreUnsupportedContent": {  };
  "libraryTrash.resolveOriginalBeforeNew": {  };
  "libraryTrash.locationAndNameRequired": {  };
  "libraryTrash.preparingExactChanges": {  };
  "libraryTrash.prepareRequestMismatch": {  };
  "libraryTrash.checkLocationAndAllChanges": {  };
  "libraryTrash.originalRequestRetainedSuffix": {  };
  "libraryTrash.noConfirmablePreparedRestore": {  };
  "libraryTrash.executingConfirmedRestore": {  };
  "libraryTrash.checkingOriginalResult": {  };
  "libraryTrash.statusOtherOperation": {  };
  "libraryTrash.originalPrepareIdChanged": {  };
  "libraryTrash.originalStillPrepared": {  };
  "libraryTrash.originalPreparationFound": {  };
  "libraryTrash.failureOriginalRecordRetained": { p0: string };
  "libraryTrash.restoredOpenInformationUnavailable": {  };
  "libraryTrash.restoredOpened": {  };
  "libraryTrash.restoredOpenIncomplete": { p0: string };
  "libraryTrash.resultRequestMismatch": {  };
  "libraryTrash.resultPreparedMismatch": {  };
  "libraryTrash.restoreComplete": {  };
  "libraryTrash.restoreNotApplied": {  };
  "libraryTrash.restoreUnconfirmedNoRepeat": {  };
  "libraryTrash.resultUnknownSuffix": {  };
  "libraryTrash.title": {  };
  "libraryTrash.description": {  };
  "libraryTrash.readingRecords": {  };
  "libraryTrash.confirmedOriginalRestore": {  };
  "libraryTrash.restorePreview": {  };
  "libraryTrash.restoreNameSummary": { p0: string };
  "libraryTrash.targetParentSummary": { p0: string };
  "libraryTrash.pendingOtherLibrary": { p0: string };
  "libraryTrash.fileChangeCount": { p0: number };
  "libraryTrash.changeRestoreTo": {  };
  "libraryTrash.changeRestoreCopyTo": {  };
  "libraryTrash.changeMoveTo": {  };
  "libraryTrash.changeRename": {  };
  "libraryTrash.changeMoveOutRecycle": {  };
  "libraryTrash.changeRestoreContentTo": {  };
  "libraryTrash.changeFallback": {  };
  "libraryTrash.cancelPreparation": {  };
  "libraryTrash.executeConfirmedOriginal": {  };
  "libraryTrash.confirmRestore": {  };
  "libraryTrash.openRestoredNote": {  };
  "libraryTrash.noReadableRecords": {  };
  "libraryTrash.recordsReadIncomplete": {  };
  "libraryTrash.refreshRecords": {  };
  "stylePanel.unresolvedDraftCannotReread": {  };
  "stylePanel.sourceEditedControlsPaused": {  };
  "stylePanel.nativeParameterNotUnique": {  };
  "stylePanel.valueTypeMismatch": {  };
  "stylePanel.numberOutOfRange": {  };
  "stylePanel.selectNativeOption": {  };
  "stylePanel.cannotPrepare": {  };
  "stylePanel.noChanges": {  };
  "stylePanel.prepareBasisMismatch": {  };
  "stylePanel.viewPreparedSourceFirst": {  };
  "stylePanel.saveReceiptPlanMismatch": {  };
  "stylePanel.operationPending": {  };
  "stylePanel.syntaxInvalid": {  };
  "stylePanel.styleEntryNotUnique": {  };
  "stylePanel.parameterUndeclaredOrRepeated": {  };
  "stylePanel.parameterComputedOrAdvanced": {  };
  "stylePanel.nameCustomized": {  };
  "stylePanel.nativeElementUnconfirmed": {  };
  "stylePanel.ruleScopeUnconfirmed": {  };
  "stylePanel.languageChinese": {  };
  "stylePanel.languageJapanese": {  };
  "stylePanel.regionUnspecified": {  };
  "stylePanel.regionChinaMainland": {  };
  "stylePanel.regionHongKong": {  };
  "stylePanel.regionTaiwan": {  };
  "stylePanel.regionUnitedStates": {  };
  "stylePanel.regionUnitedKingdom": {  };
  "stylePanel.regionJapan": {  };
  "stylePanel.regionKorea": {  };
  "stylePanel.regionFrance": {  };
  "stylePanel.regionGermany": {  };
  "stylePanel.retainNativeValue": { p0: string };
  "stylePanel.title": {  };
  "stylePanel.nativeStyleDescription": {  };
  "stylePanel.automaticallyApplyStyle": {  };
  "stylePanel.advancedNativeSource": {  };
  "stylePanel.sourceEditingDescription": {  };
  "stylePanel.moduleSource": {  };
  "stylePanel.openStyleFileSource": {  };
  "stylePanel.restoreReadSettings": {  };
  "stylePanel.viewChanges": {  };
  "stylePanel.applyLibraryStyle": {  };
  "stylePanel.committedRereadSuffix": {  };
  "stylePanel.unconfirmedRetrySameSuffix": {  };
  "stylePanel.draftUnapplied": {  };
  "stylePanel.confirmSamePreparation": {  };
  "stylePanel.rereadCommittedSettings": {  };
  "stylePanel.confirmSameSave": {  };
  "stylePanel.noLosslessSimplifiedControls": {  };
  "stylePanel.readStyleRestoredDiskUnchanged": {  };
  "stylePanel.nativeChangesToSave": {  };
  "stylePanel.beforeOperation": {  };
  "stylePanel.afterOperation": {  };
  "stylePanel.preparedCheckApply": {  };
  "stylePanel.styleSavedRecompiling": {  };
  "stylePanel.styleSavedRefreshFailed": { p0: string };
  "stylePanel.stillProcessingDraftRetained": {  };
  "workspaceTools.toolbar": {  };
  "workspaceTools.createdNoteOpenResultMissing": {  };
  "workspaceTools.importReceiptLibraryLocationMissing": {  };
  "workspaceTools.compileBeforeProofreading": {  };
  "workspaceTools.openLibraryFirst": {  };
  "workspaceTools.libraryChangedRereadSuggestions": {  };
  "workspaceTools.linksAnnotations": {  };
  "workspaceTools.queriesViews": {  };
  "workspaceTools.sync": {  };
  "workspaceTools.processingDefaultsVocabulary": {  };
  "workspaceTools.sharedDefaultsCommitted": {  };
  "workspaceTools.noteResources": {  };
  "workspaceTools.previousResourceImportConfirmed": {  };
  "workspaceTools.previousImportIncomplete": {  };
  "workspaceTools.resourceSizeLimit": {  };
  "workspaceTools.noteChangedSelectResourceAgain": {  };
  "workspaceTools.importResource": {  };
  "workspaceTools.resourceCopyDescription": { p0: string; p1: string };
  "workspaceTools.currentResourceManifest": {  };
  "workspaceTools.import": {  };
  "workspaceTools.resourceImportUnconfirmed": {  };
  "workspaceTools.draftChangedPrepareAgain": {  };
  "workspaceTools.linkSourceChangesIncomplete": {  };
  "workspaceTools.linkProposalPreviewMismatch": {  };
  "workspaceTools.linkUpdatedInDraft": {  };
  "workspaceTools.committedUiUpdateIncomplete": {  };
  "workspaceTools.openLibraryBeforeStyle": {  };
  "remoteSync.title": {  };
  "remoteSync.description": {  };
  "remoteSync.serviceAddress": {  };
  "remoteSync.fullSyncCredential": {  };
  "remoteSync.transferProgress": {  };
  "remoteSync.progressCounts": { p0: string; p1: string; p2: string; p3: string };
  "remoteSync.finishPreparationOrTransfer": {  };
  "remoteSync.readDirectorySelectObject": {  };
  "remoteSync.pairingChanged": {  };
  "remoteSync.confirmingOriginalTransfer": {  };
  "remoteSync.readRemoteCatalog": {  };
  "remoteSync.readingRemoteCatalog": {  };
  "remoteSync.remoteObject": { p0: string; p1: string };
  "remoteSync.remoteObjectCount": { p0: number };
  "remoteSync.uploadSelectedLocal": {  };
  "remoteSync.receiveSelectedRemote": {  };
  "remoteSync.stopRemoteTransfer": {  };
  "remoteSync.readingOriginalTransferStatus": {  };
  "syncRevalidation.kindLibraryBookmark": {  };
  "syncRevalidation.kindPropertyDefinitions": {  };
  "syncRevalidation.keepOriginalVersion": { p0: string };
  "syncRevalidation.useRepairedContent": { p0: string; p1: string };
  "syncRevalidation.object": {  };
  "syncRevalidation.decision": {  };
  "syncRevalidation.localOriginalVersion": {  };
  "syncRevalidation.reviewedVersion": {  };
  "syncRevalidation.checkWithTransactionOrDependencies": {  };
  "syncRevalidation.semanticDependencies": { p0: string; p1: string };
  "syncRevalidation.noOtherObjects": {  };
  "syncRevalidation.technicalVersionsRequest": {  };
  "syncRevalidation.title": {  };
  "syncRevalidation.description": {  };
  "syncRevalidation.candidateDescription": {  };
  "syncRevalidation.candidateHistoryMissingPieces": {  };
  "syncRevalidation.readActualDependencies": {  };
  "syncRevalidation.resolveUnconfirmedRepairInput": {  };
  "syncRevalidation.reviewSelectionChanged": {  };
  "syncRevalidation.confirmDependenciesPreview": {  };
  "syncRevalidation.receivedBranchCount": { p0: number };
  "syncRevalidation.dependencyCandidateOnly": {  };
  "syncRevalidation.keepCompleteVersion": { p0: string };
  "syncRevalidation.technicalCommitDependencies": {  };
  "syncRevalidation.selectedDecision": { p0: string };
  "syncRevalidation.unselectedNoDecision": {  };
  "syncRevalidation.keepBranchDescription": {  };
  "syncRevalidation.readOriginalFile": { p0: string };
  "syncRevalidation.resolveFileRepairInput": {  };
  "syncRevalidation.fileReadBasisChanged": {  };
  "syncRevalidation.repairContent": { p0: string };
  "syncRevalidation.adoptFileRepair": {  };
  "syncRevalidation.repairAdoptedRereadDependencies": {  };
  "syncRevalidation.sameAsOriginalKeepRevision": {  };
  "syncRevalidation.repairUnadopted": {  };
  "syncRevalidation.discardUnadoptedInput": {  };
  "syncRevalidation.actualReviewBasis": {  };
  "syncRevalidation.checkReviewBeforePreview": {  };
  "syncRevalidation.annotationTargetState": { p0: string; p1: string };
  "syncRevalidation.targetVerified": {  };
  "syncRevalidation.discussionRetainedTargetUnavailable": {  };
  "error.core.committedDraftUpdateUnavailable": {  };
  "error.core.windowsFileProtectionFailed": {  };
  "error.core.retainForeignDeviceState": {  };
  "error.core.desktopPreferenceRevisionChanged": {  };
  "error.core.actorFeatureUnavailable": {  };
  "error.core.actorLibraryUnbound": {  };
  "error.core.actorFeatureNotPrepared": {  };
  "error.core.actorFeaturePlanUnavailable": {  };
  "error.core.actorFeatureWorkspaceMismatch": {  };
  "error.core.actorLibraryWorkspaceChanged": {  };
  "error.core.competingSettingsInputs": {  };
  "error.core.missingSettingsDependency": {  };
  "error.core.originalSettingsChanged": {  };
  "error.core.snapshotFileCount": { limit: number };
  "error.core.snapshotLimitUnsupported": {  };
  "error.core.recoveryInstallationUnresolved": { operationId: string };
  "error.core.pendingOriginalOperation": { operationId: string };
  "error.core.testInterrupted": { point: string };
  "error.core.concurrentSemanticDependency": { object: string };
  "error.core.changedSemanticDependency": { object: string };
  "error.core.originalWriterEvidenceRequired": {  };
  "error.api.workerIoFailure": {  };
  "error.api.workerExecutableUnavailable": {  };
  "error.api.workerStartFailed": {  };
  "error.api.workerInputEncodingFailed": {  };
  "error.api.workerPipeFailure": {  };
  "error.api.workerOutputEncodingFailed": {  };
  "error.api.workerRequestInvalid": {  };
  "error.api.workerFrozenEncodingInvalid": {  };
  "error.api.workerNotesInputBudget": {  };
  "error.api.workerNotesFrozenFilesRequired": {  };
  "error.api.workerNotesSizeOverflow": {  };
  "error.api.workerNotesFrozenFilesBudget": {  };
  "error.api.workerNotesSourceBudget": {  };
  "error.api.workerNotesResultBudget": {  };
  "error.api.workerRenderInputBudget": {  };
  "error.api.workerRenderSizeOverflow": {  };
  "error.api.workerRenderFrozenFilesBudget": {  };
  "error.previewDisplayTreeBudget": {  };
  "error.api.launchRootUnavailable": {  };
  "error.api.launchPathUnavailable": {  };
  "error.api.launchDocumentUnavailable": {  };
  "error.core.sync.newFileContentRoleRequired": {  };
  "error.core.sync.incomingDirectoryOccupied": {  };
  "error.core.sync.canonicalSourceBlobUnavailable": {  };
  "error.core.sync.compoundCreateOutputOverlap": {  };
  "error.core.sync.compoundIncomingFilesOverlap": {  };
  "error.core.sync.compoundResourceOwnerIdentityDuplicate": {  };
  "error.core.sync.compoundParticipantAddressesOverlap": {  };
  "error.core.sync.compoundPlacementParentOrCycle": {  };
  "error.core.sync.receiverControlReplacementForbidden": {  };
  "error.core.sync.directoryIdentityChanged": {  };
  "error.core.sync.directoryMarkerRoleMismatch": {  };
  "error.core.sync.ownedResourceBindingDuplicateOrInvalid": {  };
  "error.core.sync.ownedResourceBindingIncomplete": {  };
  "error.core.sync.explicitExternalAdoptionIntentRequired": {  };
  "error.core.sync.replicaApplicationIntentRequired": {  };
  "error.core.sync.replicaCreationIntentRequired": {  };
  "error.core.sync.incomingCanonicalNodeIdentityChanged": {  };
  "error.core.sync.incomingContentMissing": {  };
  "error.core.sync.incomingFileOutsideRoot": {  };
  "error.core.sync.incomingFilesOverlap": {  };
  "error.core.sync.incomingResourceAdmissionMismatch": {  };
  "error.core.sync.ownedResourceManifestInvalid": {  };
  "error.core.sync.originalDirectoryAdmissionMissing": {  };
  "error.core.sync.originalNodeAdmissionChanged": {  };
  "error.core.sync.mergeContainsUnrelatedBlobs": {  };
  "error.core.sync.mergedContentOrPredecessorInvalid": {  };
  "error.core.sync.incomingFileBlobMissing": {  };
  "error.core.sync.newNodeParticipantOverlap": {  };
  "error.core.sync.newConfigurationParticipantOverlap": {  };
  "error.core.sync.newDirectoryMarkerMissing": {  };
  "error.core.sync.newResourceOwnerIdentityDuplicate": {  };
  "error.core.sync.nodeCanonicalSourceMissing": {  };
  "error.core.sync.competingAdoptionObservations": {  };
  "error.core.sync.observedLeafAdoptionDuplicate": {  };
  "error.core.sync.frozenProposalCancellationRequired": {  };
  "error.core.sync.retirementRequiresPlacedContent": {  };
  "error.core.sync.originalWorkspaceControlUnavailable": {  };
  "error.core.sync.placementParentOrCycle": {  };
  "error.core.sync.portableNodeDeclarationMismatch": {  };
  "error.core.sync.receiverFilesOverlap": {  };
  "error.core.sync.receiverPathOutsideRoot": {  };
  "error.core.sync.replicaIdentityChanged": {  };
  "error.core.sync.replicaBindingIdentityMismatch": {  };
  "error.core.sync.resourceIdentityDuplicateAcrossObjects": {  };
  "error.core.sync.resourceIdentityMissing": {  };
  "error.core.sync.resourceNodeOwnerMissing": {  };
  "error.core.sync.resourceManifestUnavailable": {  };
  "error.core.sync.resourcePathMissing": {  };
  "error.core.sync.resourceReferenceIdentityMissing": {  };
  "error.core.sync.resolutionSelectionBoundedNonempty": {  };
  "error.core.sync.selectedFileBlobMissing": {  };
  "error.core.sync.selectedLibraryReplicaFamilyMismatch": {  };
  "error.core.sync.selectedObjectUnavailable": {  };
  "error.core.sync.semanticEvidenceOriginalTransactionRequired": {  };
  "error.core.sync.tagRegistryOriginalObservationChanged": {  };
  "error.core.sync.originalRetiredSourceUnavailable": {  };
  "error.core.sync.retainedSyncProposalRequired": {  };
  "error.core.sync.receiverDirectoryOwnerConflict": {  };
  "error.core.sync.mergeBlobsUnexpected": {  };
  "error.core.directoryIdentity.registryPhysicalIdentityUnadmitted": {  };
  "error.core.directoryIdentity.tagHasNoCommittedBinding": { tagId: string };
  "error.data.query.i64SumOverflowOrTypeMismatch": {  };
  "error.data.query.sumSupportsIntegerOrNativeExactDecimal": {  };
  "error.data.queryNativeProducts.finalDocumentTitleProducersDisagree": {  };
  "error.data.recurrence.eventRangeRequired": {  };
  "hostedCitations.inputCacheUnparseable": {  };
  "hostedCitations.catalogFormatUnconfirmed": {  };
  "hostedCitations.catalogReadIncomplete": {  };
  "hostedCitations.insertionDescription": {  };
  "hostedCitations.receiptCurrentBasisMissing": {  };
  "hostedCitations.basisChangedReread": {  };
  "hostedCitations.checkWritableDraftAndSave": {  };
  "hostedCitations.proposalEnteredDraft": { p0: string };
  "hostedCitations.proposalIncomplete": {  };
  "hostedCitations.authorizationChanged": {  };
  "hostedCitations.recoveryNotWritable": {  };
  "hostedCitations.inputNotDurable": {  };
  "hostedCitations.checkDraftAndOriginalSave": {  };
  "hostedCitations.nativeKeyInvalid": {  };
  "hostedCitations.originalWorkUnavailable": {  };
  "hostedCitations.citationBindingEnteredDraft": {  };
  "hostedCitations.proposalIncompleteOriginalRetained": {  };
  "hostedCitations.title": {  };
  "hostedCitations.readControlsAndRelations": {  };
  "hostedCitations.citationReadIncomplete": {  };
  "hostedCitations.navigationIncomplete": {  };
  "hostedCitations.catalogPartial": {  };
  "hostedCitations.workLabel": {  };
  "hostedCitations.selectAuthorizedWork": {  };
  "hostedCitations.originalWorkOutsideCatalog": {  };
  "hostedCitations.nativeCitationKey": {  };
  "hostedCitations.addProposalToDraft": {  };
  "hostedContentImport.nativePackage": {  };
  "hostedContentImport.inspectOriginal": {  };
  "hostedContentImport.prepareFixedSlotImport": {  };
  "hostedContentImport.recoveryUnparseable": {  };
  "hostedContentImport.fixedSlot": {  };
  "hostedContentImport.format": {  };
  "hostedContentImport.original": {  };
  "hostedContentImport.title": {  };
  "hostedContentImport.description": {  };
  "hostedContentImport.refreshSlots": {  };
  "hostedContentImport.authorizationChanged": {  };
  "hostedContentImport.recoveryNotWritable": {  };
  "hostedContentImport.originalRequestNotDurable": {  };
  "hostedContentImport.originalSizeLimit": {  };
  "hostedContentImport.originalReadNotPrepared": {  };
  "hostedContentImport.slotCatalogUnconfirmed": {  };
  "hostedContentImport.selectSlotFormatOriginal": {  };
  "hostedContentImport.originalCanCreate": {  };
  "hostedContentImport.originalConflictsOrUnmappedReferences": {  };
  "hostedContentImport.committedDraftRetained": {  };
  "hostedContentImport.uploadPlanPrepared": {  };
  "hostedContentImport.factsCheckedNotFalseSuccess": {  };
  "hostedContentImport.checkOriginalUploadLosses": {  };
  "hostedContentImport.memberScopeUnconfirmed": {  };
  "hostedContentImport.selectAuthorizedEmptySlot": {  };
  "hostedContentImport.targetUnavailableSuffix": {  };
  "hostedContentImport.originalSlotUnavailable": {  };
  "hostedContentImport.currentOriginalSummary": { p0: string; p1: string; p2: string };
  "hostedContentImport.readingSuffix": {  };
  "hostedContentImport.selectOriginalHint": {  };
  "hostedContentImport.discardCorruptRecovery": {  };
  "hostedContentImport.exactOriginalInspection": {  };
  "hostedContentImport.originalInspectionSummary": { p0: string; p1: string; p2: string };
  "hostedContentImport.canPrepareCreation": {  };
  "hostedContentImport.cannotPrepare": {  };
  "hostedContentImport.originalOperation": {  };
  "hostedContentImport.originalUploadSummary": { p0: string; p1: string; p2: string; p3: number };
  "hostedContentImport.idRetainedAwaitingAuthorization": {  };
  "hostedContentImport.laterInputRetainedOriginalPlanOnly": {  };
  "hostedContentImport.planRecordCount": { p0: string };
  "hostedContentImport.lossConsentAria": {  };
  "hostedContentImport.lossConsentLabel": {  };
  "hostedContentImport.commitOriginalPlan": {  };
  "hostedContentImport.queryOriginalOperation": {  };
  "hostedContentImport.retryCompleteOriginalRequest": {  };
  "hostedContentImport.endUninstalledOriginal": {  };
  "hostedContentImport.locatorNotReadPermission": {  };
  "hostedContentImport.viewAuthorizedMembers": {  };
  "hostedContentImport.endCompletedReceiptKeepOriginal": {  };
  "hostedContentImport.authorizedMembers": {  };
  "hostedContentImport.membersPartial": {  };
  "hostedContentImport.membersScopeDescription": {  };
  "hostedContentImport.openMember": { p0: string };
  "hostedMediaImport.prepareCollectionImport": {  };
  "hostedMediaImport.collection": {  };
  "hostedMediaImport.name": {  };
  "hostedMediaImport.original": {  };
  "hostedMediaImport.title": {  };
  "hostedMediaImport.description": {  };
  "hostedMediaImport.readAllowed": {  };
  "hostedMediaImport.readDenied": {  };
  "hostedMediaImport.downloadAllowed": {  };
  "hostedMediaImport.downloadDenied": {  };
  "hostedMediaImport.importAllowed": {  };
  "hostedMediaImport.importDenied": {  };
  "hostedMediaImport.recycledReadOnlySuffix": {  };
  "hostedMediaImport.originalCollectionUnavailable": { p0: string };
  "hostedMediaImport.recoveryNotWritable": {  };
  "hostedMediaImport.storageUnavailable": {  };
  "hostedMediaImport.originalSizeLimit": {  };
  "hostedMediaImport.inputChangedDuringRead": {  };
  "hostedMediaImport.originalReadRequestPersistenceRequired": {  };
  "hostedMediaImport.resultUnconfirmed": {  };
  "hostedMediaImport.readingKeepInput": {  };
  "hostedMediaImport.committedLocatorNotAuthority": {  };
  "hostedMediaImport.planPrepared": {  };
  "hostedMediaImport.originalEndedNotSaved": {  };
  "hostedMediaImport.originalNeedsVerification": {  };
  "hostedMediaImport.originalSummary": { p0: string; p1: string; p2: string };
  "hostedMediaImport.readingSuffix": {  };
  "hostedMediaImport.selectOriginalHint": {  };
  "hostedMediaImport.recoveryUnparseable": {  };
  "hostedMediaImport.discardCorruptRecovery": {  };
  "hostedMediaImport.originalOperation": {  };
  "hostedMediaImport.originalOwnershipSummary": { p0: string; p1: string; p2: string };
  "hostedMediaImport.uploadPreviewUnavailable": {  };
  "hostedMediaImport.laterInputChangedBasis": {  };
  "hostedMediaImport.queryOriginalOperation": {  };
  "hostedMediaImport.retryOriginalPreparation": {  };
  "hostedMediaImport.commitOriginalPlan": {  };
  "hostedMediaImport.inputOrAuthorityChanged": {  };
  "hostedMediaImport.endUninstalledOriginal": {  };
  "hostedMediaImport.locatorRequiresIndependentAuthority": {  };
  "hostedMediaImport.clearCompletedReceiptKeepFile": {  };
  "hostedRegistry.originalSelectionUnavailable": {  };
  "hostedRegistry.recoveryUnparseable": {  };
  "hostedRegistry.authorizationChanged": {  };
  "hostedRegistry.recoveryNotWritable": {  };
  "hostedRegistry.requestNotDurable": {  };
  "hostedRegistry.catalogFormatUnconfirmed": {  };
  "hostedRegistry.committedNavigationOnly": {  };
  "hostedRegistry.checkProposalThenCommit": {  };
  "hostedRegistry.factsCheckedNotFalseSuccess": {  };
  "hostedRegistry.readAuthorizedCatalogFirst": {  };
  "hostedRegistry.addressEligibilityUnconfirmed": {  };
  "hostedRegistry.authorizedTag": {  };
  "hostedRegistry.authorizedDirectory": {  };
  "hostedRegistry.copyVerifiedAddress": {  };
  "hostedRegistry.checkingSelectedTagIdentity": {  };
  "hostedRegistry.title": {  };
  "hostedRegistry.refreshCatalogs": {  };
  "hostedRegistry.navigationScopeDescription": {  };
  "hostedRegistry.directoryCatalogPartial": {  };
  "hostedRegistry.checkDirectory": { p0: string };
  "hostedRegistry.tagCatalogPartial": {  };
  "hostedRegistry.tagReadUnavailable": {  };
  "hostedRegistry.authorizedTagCatalog": {  };
  "hostedRegistry.proposal": {  };
  "hostedRegistry.operationKind": {  };
  "hostedRegistry.admitDirectory": {  };
  "hostedRegistry.createTag": {  };
  "hostedRegistry.renameTag": {  };
  "hostedRegistry.moveTag": {  };
  "hostedRegistry.directorySlot": {  };
  "hostedRegistry.selectSlot": {  };
  "hostedRegistry.targetTag": {  };
  "hostedRegistry.completeStructureNotReadable": {  };
  "hostedRegistry.tagDisplayName": {  };
  "hostedRegistry.sameNameTagCount": { p0: number };
  "hostedRegistry.prepareProposal": {  };
  "hostedRegistry.originalOperation": {  };
  "hostedRegistry.idAwaitingAuthorization": {  };
  "hostedRegistry.originalTag": {  };
  "hostedRegistry.proposedName": {  };
  "hostedRegistry.originalParent": {  };
  "hostedRegistry.proposedParent": {  };
  "hostedRegistry.commitOriginalProposal": {  };
  "hostedRegistry.checkOriginalOperation": {  };
  "hostedRegistry.endUninstalledOriginal": {  };
  "hostedRegistry.checkCurrentOriginalAddress": {  };
  "hostedRegistry.prepareAnotherOperation": {  };
  "hostedBackup.recoveryUnparseable": {  };
  "hostedBackup.authorizationChanged": {  };
  "hostedBackup.recoveryNotWritable": {  };
  "hostedBackup.requestNotDurable": {  };
  "hostedBackup.eligibilityUnconfirmed": {  };
  "hostedBackup.generatedOriginalArtifact": {  };
  "hostedBackup.committedArtifactUnavailable": {  };
  "hostedBackup.planPrepared": {  };
  "hostedBackup.factsCheckedNotFalseSuccess": {  };
  "hostedBackup.generationNotPermitted": {  };
  "hostedBackup.checkOriginalPlan": {  };
  "hostedBackup.closeReceiptUnconfirmed": {  };
  "hostedBackup.artifactNotAuthorizedForDownload": {  };
  "hostedBackup.downloadLengthIncomplete": {  };
  "hostedBackup.downloadDigestMismatch": {  };
  "hostedBackup.verifiedDelivery": { p0: string };
  "hostedBackup.title": {  };
  "hostedBackup.description": {  };
  "hostedBackup.discardCorruptRecovery": {  };
  "hostedBackup.prepareBackup": {  };
  "hostedBackup.refreshEligibility": {  };
  "hostedBackup.originalRequest": {  };
  "hostedBackup.idAwaitingAuthorization": {  };
  "hostedBackup.committedArtifactUnavailableNoReplacement": {  };
  "hostedBackup.consentAria": {  };
  "hostedBackup.consentLabel": {  };
  "hostedBackup.generateOriginalPlan": {  };
  "hostedBackup.queryOriginalRequest": {  };
  "hostedBackup.retryOriginalPreparation": {  };
  "hostedBackup.endUninstalledPlan": {  };
  "hostedBackup.downloadOriginalBackup": {  };
  "hostedBackup.closeArtifact": {  };
  "hostedBackup.endCompletedReceipt": {  };
  "diagramRender.widthOutOfRange": {  };
  "diagramRender.pngContentUnsupported": {  };
  "diagramRender.externalResourcesDisallowed": {  };
  "diagramRender.styleNeedsExternalResources": {  };
  "diagramRender.dimensionsMissing": {  };
  "diagramRender.imageTooTall": {  };
  "diagramRender.pngUnavailable": {  };
  "diagramRender.pngFailed": {  };
  "diagramState.sourceLengthInvalid": {  };
  "diagramState.sourceControlCharacters": {  };
  "diagramState.offlineSourceUnsupported": {  };
  "diagramState.exactPngSizeUnsupported": {  };
  "diagramState.pngSizeMismatch": {  };
  "diagramState.identityInvalid": {  };
  "diagramState.sourceBasisChanged": {  };
  "diagramState.draftSizeLimit": {  };
  "diagramState.imageSourceMismatch": {  };
  "diagramPanel.noteNotEditable": {  };
  "diagramPanel.openEditableNoteFirst": {  };
  "diagramPanel.closeKeepInput": {  };
  "diagramPanel.mermaidSource": {  };
  "diagramPanel.pngWidth": {  };
  "diagramPanel.diagramLocation": {  };
  "diagramPanel.newDiagramAtEnd": {  };
  "diagramPanel.diagramChoice": { p0: number; p1: string; p2: string };
  "diagramPanel.sourceChangedSuffix": {  };
  "diagramPanel.generatePngPreview": {  };
  "diagramPanel.generatingOffline": {  };
  "diagramPanel.pngGeneratedSummary": { p0: number; p1: number };
  "diagramPanel.confirmImageWriteDraft": {  };
  "diagramPanel.noteOrPermissionChanged": {  };
  "diagramPanel.diagramWrittenToDraft": {  };
  "diagramPanel.pngPreviewAlt": {  };
  "diagramPanel.sourceOrSizeChanged": {  };
  "diagramPanel.sourceAndPngDescription": {  };
  "diagramPanel.pngWidthRange": {  };
  "latexInsertion.openEditableNoteFirst": {  };
  "latexInsertion.selectionCharacterBoundaryInvalid": {  };
  "latexInsertion.noteOrSelectionBasisChanged": {  };
  "latexInsertion.draftChangedDuringPreview": {  };
  "latexInsertion.nativeFormulaCompileFailed": {  };
  "latexInsertion.completeDocumentPreview": {  };
  "latexInsertion.layoutRequiresPagination": {  };
  "latexInsertion.noteOrEligibilityChanged": {  };
  "latexInsertion.formulaEnteredDraft": {  };
  "latexInsertion.insertConfirmationHint": {  };
  "latexInsertion.replaceConfirmationHint": {  };
  "mathLatex.supportFractionsRoots": {  };
  "mathLatex.supportOperators": {  };
  "mathLatex.supportDelimiters": {  };
  "mathLatex.supportEnvironments": {  };
  "mathLatex.supportText": {  };
  "mathLatex.unsupportedExecution": {  };
  "mathLatex.depthLimit": { p0: number };
  "mathLatex.commandAfterBackslashMissing": {  };
  "mathLatex.duplicateScript": { p0: string };
  "mathLatex.superscriptPrefix": {  };
  "mathLatex.subscriptPrefix": {  };
  "mathLatex.groupClosingBraceMissing": {  };
  "mathLatex.argumentMissing": {  };
  "mathLatex.textBracesRequired": { p0: string };
  "mathLatex.textDepthLimit": { p0: number };
  "mathLatex.textCommandNotExecuted": { p0: string; p1: string };
  "mathLatex.textCharacterEscapeRequired": { p0: string; p1: string };
  "mathLatex.textClosingBraceMissing": { p0: string };
  "mathLatex.delimiterUnsupported": {  };
  "mathLatex.rightDelimiterMissing": {  };
  "mathLatex.environmentUnsupported": { p0: string };
  "mathLatex.cellLimit": { p0: number };
  "mathLatex.customRowSpacingUnsupported": {  };
  "mathLatex.environmentEndMissing": { p0: string; p1: string };
  "mathLatex.environmentEndMismatch": { p0: string; p1: string };
  "mathLatex.casesColumnLimit": {  };
  "mathLatex.matrixColumnsMismatch": {  };
  "mathLatex.atomLimit": { p0: number };
  "mathLatex.unsafeCommandNotExecuted": { p0: string };
  "mathLatex.rootIndexIncomplete": {  };
  "mathLatex.unexpectedCommand": { p0: string };
  "mathLatex.commandUnknown": { p0: string };
  "mathLatex.unexpectedCharacter": { p0: string };
  "mathLatex.characterNeedsTextOrEscape": { p0: string };
  "mathLatex.chineseTextSemantics": {  };
  "mathLatex.characterMathMeaningUnsupported": { p0: string };
  "mathLatex.inputLimit": { p0: number };
  "mathLatex.controlCharactersUnsupported": {  };
  "mathLatex.unicodeIncomplete": {  };
  "mathLatex.outerDelimiterUnclosed": {  };
  "mathLatex.formulaInputRequired": {  };
  "mathLatex.dialogLabel": {  };
  "mathLatex.originalInputLabel": {  };
  "mathLatex.insertionMode": {  };
  "mathLatex.inlineFormula": {  };
  "mathLatex.displayFormula": {  };
  "mathLatex.convertPreview": {  };
  "mathLatex.confirmInsert": {  };
  "mathLatex.cancelInsertion": {  };
  "mathLatex.nativeEditingDescription": {  };
  "mathLatex.conversionSupport": {  };
  "mathLatex.inputChangedConvertAgain": {  };
  "mathLatex.diagnosticCharacterRange": { p0: string; p1: number; p2: number };
  "mathLatex.generatingPreview": {  };
  "mathLatex.sourcePreviewGenerated": {  };
  "mathLatex.previewGenerated": {  };
  "mathLatex.previewFailedInputRetained": { p0: string };
  "mathLatex.insertedOriginalRetained": {  };
  "mathLatex.insertionFailedInputRetained": { p0: string };
  "mathLatex.cancelledDraftUnchanged": {  };
  "mathLatex.insertionBusy": {  };
  "mathSelection.notCurrentNativeMathTree": {  };
  "mathSelection.formulaNoLongerInProjection": {  };
  "mathSelection.uniqueCurrentSourceRangeMissing": {  };
  "mathSelection.subexpressionSourceUnproven": {  };
  "mathSelection.rangeLabel": {  };
  "mathSelection.chooseRangeKind": {  };
  "mathSelection.wholeFormula": {  };
  "mathSelection.symbol": {  };
  "mathSelection.subexpression": {  };
  "mathSelection.candidateRange": { p0: string; p1: string; p2: number; p3: number };
  "mathSelection.actualSourceRange": {  };
  "mathSelection.noProvenRange": {  };
  "mathSelection.useRange": {  };
  "mathSelection.sourceChangedInputRetained": {  };
  "nativeCitation.sourceBoundaryRequired": {  };
  "nativeCitation.multipleWorkKeys": {  };
  "nativeCitation.suggestedKeyInvalid": {  };
  "nativeCitation.suggestedKeyConflict": {  };
  "nativeCitation.formNormal": {  };
  "nativeCitation.formNarrative": {  };
  "nativeCitation.formAuthorOnly": {  };
  "nativeCitation.formYearOnly": {  };
  "nativeCitation.formFullEntry": {  };
  "nativeCitation.formBibliographyOnly": {  };
  "nativeCitation.catalogUnavailable": {  };
  "nativeCitation.catalogPartial": {  };
  "nativeCitation.authorizedScopeRead": {  };
  "nativeCitation.typeNoteLink": {  };
  "nativeCitation.typeFormalCitation": {  };
  "nativeCitation.typeCrossReference": {  };
  "nativeCitation.insertionType": {  };
  "nativeCitation.citationForm": {  };
  "nativeCitation.supplementPlaceholder": {  };
  "nativeCitation.customDisplayPlaceholder": {  };
  "nativeCitation.searchTargets": {  };
  "nativeCitation.selectTarget": {  };
  "nativeCitation.targetAria": {  };
  "nativeCitation.nativeKeyPlaceholder": {  };
  "nativeCitation.selectPublishedWork": {  };
  "nativeCitation.formAndStyleDescription": {  };
  "nativeCitation.authoredDisplayDescription": {  };
  "nativeCitation.insertFormalCitation": {  };
  "nativeCitation.insertNoteLink": {  };
  "nativeCitation.insertNativeCitation": {  };
  "nativeCitation.selectLocalTarget": {  };
  "nativeCitation.unlabelledTargetChoice": { p0: string; p1: string };
  "nativeCitation.crossReferenceTarget": {  };
  "nativeCitation.crossReferenceNumber": {  };
  "nativeCitation.crossReferencePage": {  };
  "nativeCitation.crossReferenceCustomText": {  };
  "nativeCitation.crossReferenceForm": {  };
  "nativeCitation.newLabelPlaceholder": {  };
  "nativeCitation.insertCrossReference": {  };
  "nativeCitation.labelAndReferenceDescription": {  };
  "nativeCitation.previewLabelRenameScope": {  };
  "nativeCitation.renameAuthorScopeLabel": {  };
  "nativeCitation.labelRenameDescription": {  };
  "nativeCitation.bindingsAndSourceCitations": {  };
  "nativeCitation.authorizedTargetUnavailable": {  };
  "nativeCitation.bindingWithoutProvenSource": {  };
  "nativeCitation.authoredSlotCount": { p0: number };
  "nativeCitation.htmlMemberCounts": { p0: number; p1: number };
  "nativeCitation.locateDisplayMainSource": { p0: number };
  "nativeCitation.dynamicOwnershipUnproven": {  };
  "nativeCitation.renameKeyTo": { p0: string };
  "nativeCitation.previewCompleteKeyRename": {  };
  "nativeCitation.renameOwnedKey": {  };
  "nativeCitation.locateSourceKey": { p0: string };
  "nativeCitation.sourceFormStyle": { p0: string; p1: string; p2: string };
  "nativeCitation.explicitNativeExpression": {  };
  "nativeCitation.inheritedSetRule": {  };
  "nativeCitation.inheritedStyleBibliography": {  };
  "nativeCitation.bibliographyOnlySuffix": {  };
  "nativeCitation.nativeExpressionNoSafeControl": {  };
  "nativeCitation.keepCurrentOrInherited": {  };
  "nativeCitation.slotCitationForm": { p0: string };
  "nativeCitation.slotSupplement": { p0: string };
  "nativeCitation.updateChangedParametersOnly": {  };
  "nativeCitation.updateOneCitation": {  };
  "nativeCitation.citationStylePlaceholder": {  };
  "nativeCitation.updateOnlyCitationStyle": {  };
  "nativeCitation.updateOneNativeStyle": {  };
  "nativeCitation.incomingBySourceNote": {  };
  "nativeCitation.authoredIncomingUnproven": {  };
  "nativeCitation.noneFoundScopeIncomplete": {  };
  "nativeCitation.sourceCitationCount": { p0: string; p1: number };
  "nativeCitation.noteLinkDisplayText": {  };
  "nativeCitation.authorizedCurrentTitle": { p0: string };
  "nativeCitation.locateNativeLink": {  };
  "nativeCitation.currentTitleOriginalBody": { p0: string };
  "nativeCitation.targetUnavailableOldTitleHidden": {  };
  "nativeCitation.updateSelectedLinkText": {  };
  "nativeCitation.sourceCandidateTypeUnconfirmed": {  };
  "nativeCitation.unappliedOldSourceInput": {  };
  "nativeCitation.oldInputRetained": {  };
  "officeImportOptions.configuredExternalSoftware": {  };
  "officeImportOptions.captionInspectionExpired": {  };
  "officeImportOptions.captionPairingRequired": {  };
  "officeImportOptions.captionObjectPairOnce": {  };
  "error.core.operations.admittedNodeUnavailable": { nodeId: string };
  "error.core.operations.admittedSourceObjectMissing": { nodeId: string };
  "error.core.operations.sourceAdmissionChangedDuringCapture": { path: string };
  "error.core.operations.trashedNodeDeclarationDamaged": { nodeId: string };
  "error.core.operations.trashedNodeIdentityDuplicate": { nodeId: string };
  "error.core.operations.trashAdmissionChangedDuringCapture": { path: string };
  "error.data.queryAdvanced.unionRequiresProducer": {  };
  "field.label": {  };
  "capture.draftSaved": {  };
  "embeddedQuery.builderSessionChanged": {  };
  "embeddedQuery.recheckBuilder": {  };
  "error.core.captureDraft.wireMemberDuplicate": {  };
  "error.core.captureDraft.wireMembersExceeded": {  };
  "error.core.captureDraft.wireOperationMismatch": {  };
  "error.core.captureDraft.wireOperationMissing": {  };
  "error.core.backend.controlledRootRequired": {  };
  "error.core.backend.descriptorAuthorityRequired": {  };
  "error.core.backend.deviceAuthenticationKeyUnavailable": {  };
  "error.core.backend.entryBindingUnavailable": {  };
  "error.core.backend.unsupportedStorageProfile": {  };
  "error.core.backend.deviceBindingUnsupported": {  };
  "error.core.backend.deviceAuthorityRequired": {  };
  "error.core.backend.deviceProtectionUnavailable": {  };
  "error.core.posix.fileScopeUnavailable": {  };
  "error.core.posix.incompatibleFileScope": {  };
  "error.core.posix.nonUtf8Name": {  };
  "error.core.posix.nulName": {  };
  "error.core.posix.basenameRequired": {  };
  "error.core.posix.nativeFilesystemRequired": {  };
  "error.core.posix.opaqueHandleSizeUnsupported": {  };
  "error.core.posix.serviceCredentialsRequired": {  };
  "error.core.posix.absoluteEnrollmentRequired": {  };
  "error.core.posix.traversalForbidden": {  };
  "error.core.posix.administratorEnrollmentRequired": {  };
  "error.core.posix.distinctOsIdentitiesRequired": {  };
  "error.core.posix.foreignMachine": {  };
  "error.core.posix.deviceKeyProtectionRequired": {  };
  "error.core.posix.deviceKeyOutsideProfileRequired": {  };
  "error.core.posix.nonLoginServiceRequired": {  };
  "error.core.posix.physicalRootMismatch": {  };
  "error.core.posix.authorityChanged": {  };
  "error.core.posix.outsideControlledRoot": {  };
  "error.core.posix.privateOrdinaryEntryRequired": {  };
  "error.core.posix.filesystemChanged": {  };
  "error.core.posix.namespaceReadsUnavailable": {  };
  "error.core.posix.namespaceReadConflict": {  };
  "error.core.posix.readParentUnavailable": {  };
  "error.core.posix.depthBudget": {  };
  "error.core.posix.admissionBudget": {  };
  "error.core.posix.symbolicOrSpecialEntry": {  };
  "error.core.posix.descriptorAuthorityRequired": {  };
  "error.core.posix.originalEntryChangedBeforeOpen": {  };
  "error.core.posix.negativeModifiedTime": {  };
  "error.core.posix.modifiedTimeRange": {  };
  "error.core.posix.currentCoordinateUnavailable": {  };
  "error.core.posix.truncatedDirectoryEntry": {  };
  "error.core.posix.invalidDirectoryEntry": {  };
  "error.core.posix.unterminatedDirectoryEntry": {  };
  "error.core.posix.leafRequired": {  };
  "error.core.posix.crossRootMove": {  };
  "error.core.posix.entryParentUnavailable": {  };
  "error.core.posix.rootMoveForbidden": {  };
  "error.core.posix.entryBindingUnavailable": {  };
  "error.core.posix.originalEntryChanged": {  };
  "error.core.posix.parentRequired": {  };
  "error.core.posix.participantBudget": {  };
  "error.core.posix.independentRootsRequired": {  };
  "error.core.posix.participantMissing": {  };
  "error.core.posix.canonicalWitnessChanged": {  };
  "error.core.posix.directoryWitnessChanged": {  };
  "error.core.posix.movingRootMissing": {  };
  "error.core.posix.sourceParentMissing": {  };
  "error.core.posix.directoryNotRetained": {  };
  "error.core.posix.targetParentMissing": {  };
  "error.core.posix.directoryAlreadyRetained": {  };
  "error.api.workerOutputBudget": {  };
  "error.api.workerDiagnosticBudget": {  };
  "error.core.posix.freshRootBirthRequired": {  };
  "error.core.posix.extendedKeyAclForbidden": {  };
  "error.core.posix.exactUtf8BasenameRequired": {  };
  "error.core.posix.workerAccountRequired": {  };
  "error.core.posix.exclusiveServiceGroupRequired": {  };
  "error.core.posix.rootPathRequired": {  };
  "error.core.posix.rootPermissionsRequired": {  };
  "error.core.posix.enrollmentChanged": {  };
  "error.core.backend.existingDeviceIdentityUnavailable": {  };
  "loss.core.nativeImport.generatedBibliographyRetained": {  };
  "loss.core.nativeImport.resourceModuleContextRetained": {  };
  "loss.core.nativeImport.settingsRetained": {  };
  "loss.core.nativeExport.unregisteredFileOmitted": {  };
  "error.core.sync.cloneLayout.trashPlacementRequired": {  };
  "error.core.sync.cloneLayout.placementGraphIncomplete": {  };
  "error.core.sync.cloneLayout.originalCreateTreeRequired": {  };
  "error.core.sync.cloneLayout.namespaceOverlap": {  };
  "error.core.sync.memberRetirement.exactFileRevisionsRequired": {  };
  "error.core.sync.memberRetirement.placementParentInvalid": {  };
  "error.core.sync.memberRetirement.historicalBlobMissing": {  };
  "error.core.sync.memberRetirement.fileNamesAliased": {  };
  "error.core.sync.replica.setupNodeDuplicate": {  };
  "error.core.sync.replica.directoryMarkerIdentityMissing": {  };
  "error.core.sync.replica.directoryMarkerNotAdmitted": {  };
  "error.core.sync.replica.capturedFileMissing": {  };
  "error.core.sync.replica.originalCutPhysicalEvidenceMissing": {  };
  "error.core.sync.replica.capturedFileChangedDuringBinding": {  };
  "error.core.sync.replica.capturedNodeCanonicalSourceMissing": {  };
  "error.core.sync.replica.capturedSourceIdentityChanged": {  };
  "error.core.sync.replica.initialParentCheckpointMissing": {  };
  "error.core.sync.replica.publicationCommitOrderMissing": {  };
  "error.core.sync.replica.eventCommitOrderMissing": {  };
  "error.core.sync.replica.publicationObjectLocatorMissing": {  };
  "error.core.sync.replica.operationCrossesBindings": {  };
  "error.core.sync.replica.compoundOriginalApplicationRequired": {  };
  "error.core.sync.replica.relocatedObjectBasisMissing": {  };
  "error.core.sync.replica.relocatedCanonicalFileBasisMissing": {  };
  "error.core.sync.replica.relocatedCanonicalRevisionMissing": {  };
  "error.core.sync.replica.nodeCreationIdentityMissing": {  };
  "error.core.sync.replica.objectFileOutsideOwner": {  };
  "error.core.sync.replica.directoryIdentityMissing": {  };
  "error.core.sync.replica.directoryIdentityAlreadyPresent": {  };
  "error.core.sync.replica.nodeIdentityAlreadyPresent": {  };
  "error.core.sync.replica.originalBlobMissing": {  };
  "error.core.sync.revalidation.proposalSelectionInvalid": {  };
  "error.core.sync.revalidation.unrelatedBlobs": {  };
  "error.core.sync.revalidation.stateEvidenceInvalid": {  };
  "error.core.sync.revalidation.queryRowNodeOwnerRequired": {  };
  "error.core.sync.revalidation.adoptionInstalledOwnerRequired": {  };
  "error.core.sync.revalidation.adoptionObservedAfterMissing": {  };
  "error.core.sync.revalidationWriter.receivedCutSelectionInvalid": {  };
  "error.core.sync.revalidationWriter.installationReplicaMismatch": {  };
  "error.core.sync.revalidationWriter.reviewReplicaMismatch": {  };
  "error.core.sync.revalidationWriter.decisionOriginalApplicationRequired": {  };
  "error.core.sync.revalidationWriter.proposalAfterStatesMismatch": {  };
  "error.core.sync.revalidationWriter.adoptionOriginalApplicationRequired": {  };
  "error.core.sync.revalidationWriter.adoptionNoWriteTransactionRequired": {  };
  "error.core.sync.revalidationWriter.adoptionOriginalRequestRequired": {  };
  "error.core.sync.revalidationWriter.adoptionOriginalUpdateRequired": {  };
  "error.core.sync.revalidationWriter.externalAdoptionCannotRewrite": {  };
  "error.core.sync.revalidationWriter.adoptionOriginalPublicationRequired": {  };
  "error.core.sync.revalidationWriter.adoptionPublicationMismatch": {  };
  "error.core.sync.revalidationWriter.adoptionCannotCreateOwner": {  };
  "error.core.sync.revalidationWriter.adoptionOriginalCutChanged": {  };
  "error.core.sync.revalidationWriter.evidenceOriginalApplicationRequired": {  };
  "error.core.sync.revalidationWriter.historicalBlobDigestChanged": {  };
  "error.core.sync.revalidationWriter.evidenceOriginalRootMismatch": {  };
  "error.core.sync.revalidationWriter.absentConfigurationUnsupported": {  };
  "error.core.sync.store.storedRecordDigestMismatch": {  };
  "error.core.sync.store.storedManifestNotCanonical": {  };
  "error.core.sync.store.recordDigestMismatch": {  };
  "error.core.sync.store.manifestRecordBudget": {  };
  "error.core.sync.store.manifestNotCanonical": {  };
  "error.core.sync.store.blobRecordBudget": {  };
  "error.core.sync.store.transferRecordBudget": {  };
  "error.core.sync.store.receivedRevisionAmbiguous": {  };
  "error.core.sync.store.replicaFamilyMismatch": {  };
  "error.core.sync.store.recordInventoryIncomplete": {  };
  "error.core.sync.store.recordNameNotUtf8": {  };
  "error.core.sync.store.recordUnexpected": {  };
  "error.core.sync.store.recordByteBudget": {  };
  "error.core.sync.store.immutableRecordDiffers": {  };
  "error.core.sync.transport.pairedFamilyMismatch": {  };
  "error.core.sync.transport.unrelatedEntries": {  };
  "error.core.sync.revalidationWriter.annotationPreservedAwaitingReconnection": { annotationId: string };
  "error.core.sync.revalidationWriter.annotationTargetQualificationUnavailable": {  };
  "loss.core.hostedFeature.wordLayout": {  };
  "loss.core.hostedFeature.wordListNumbering": {  };
  "loss.core.hostedFeature.wordFormatRevision": {  };
  "loss.core.hostedFeature.wordCommentTarget": {  };
  "loss.core.hostedFeature.wordNestedRevision": {  };
  "loss.core.hostedFeature.wordLink": {  };
  "loss.core.hostedFeature.wordImageFormat": {  };
  "loss.core.hostedFeature.wordImageLayout": {  };
  "loss.core.hostedFeature.wordImageMissing": {  };
  "loss.core.hostedFeature.wordField": {  };
  "loss.core.hostedFeature.wordStructure": {  };
  "loss.core.hostedFeature.wordTableLayout": {  };
  "loss.core.hostedFeature.docxImport": {  };
  "loss.core.hostedFeature.generatedBibliography": {  };
  "loss.core.hostedFeature.resourceModuleContext": {  };
  "loss.core.hostedFeature.settings": {  };
  "loss.core.hostedFeature.unregisteredFiles": {  };
  "loss.core.hostedFeature.contentImport": {  };
  "loss.core.hostedFeature.structureCopy": {  };
  "desktop.startupManaged": {  };
  "desktop.preferenceUpdateFailed": {  };
  "error.data.taskReminder.memberTextRequired": { member: string };
  "error.data.taskReminder.directRecordRequired": {  };
  "error.data.taskReminder.membersNotClosed": {  };
  "error.data.taskReminder.requiredMemberMissing": {  };
  "error.data.taskReminder.intentByteBudget": {  };
  "error.data.taskReminder.identityInvalid": {  };
  "error.data.taskReminder.instantDueRequired": {  };
  "error.data.taskReminder.advanceOutOfRange": {  };
  "error.data.taskReminder.advanceOverflow": {  };
  "error.data.taskReminder.dueDayInputRequired": {  };
  "error.data.taskReminder.civilDueUnavailable": {  };
  "error.data.taskReminder.civilDueInvalid": {  };
  "error.data.taskReminder.calendarProviderUnavailable": {  };
  "error.data.taskReminder.clockMissing": {  };
  "error.data.taskReminder.nativeTimeRequired": {  };
  "error.data.taskReminder.clockInvalid": {  };
  "error.data.taskReminder.clockNotCanonical": {  };
  "error.data.taskReminder.clockLeapSecondUnsupported": {  };
  "error.data.taskReminder.fractionOutOfRange": {  };
  "error.data.taskReminder.zoneProviderUnavailable": {  };
  "error.data.taskReminder.foldInvalid": {  };
  "error.data.taskReminder.civilTimeInGap": {  };
  "error.data.taskReminder.civilTimeAmbiguous": {  };
  "error.data.taskReminder.kindUnknown": {  };
  "error.data.taskReminder.minuteOverflow": {  };
  "error.data.taskReminder.minuteCoverageUnavailable": {  };
  "error.data.taskReminder.civilDayOutOfBounds": {  };
  "error.data.taskReminder.completeCivilDueRequired": {  };
  "error.data.taskReminder.selectorCardinality": {  };
  "error.data.taskReminder.validationUnavailable": {  };
  "error.data.taskReminder.resolutionInvalid": {  };
  "desktop.sessionAlreadyAdopted": {  };
  "desktop.sessionReleaseFailed": { sessionId: string };
  "error.reminder.clockBeforeEpoch": {  };
  "error.reminder.clockOverflow": {  };
  "error.reminder.originalNotificationInvalid": {  };
  "error.reminder.deliveryDescriptionBudget": {  };
  "error.reminder.stateInvalid": {  };
  "error.reminder.librarySelectionInvalid": {  };
  "error.reminder.subscriptionInvalid": {  };
  "error.reminder.originalEffectInvalid": {  };
  "error.reminder.activationDuplicate": {  };
  "error.reminder.originalSummaryMissing": {  };
  "error.reminder.summaryRequiresPreCallFailure": {  };
  "error.reminder.recordBudget": {  };
  "error.reminder.summaryMembersInvalid": {  };
  "error.reminder.summaryEffectMismatch": {  };
  "error.reminder.summaryActivationDuplicate": {  };
  "error.reminder.settingsMutationInvalid": {  };
  "error.reminder.stateByteBudget": {  };
  "error.reminder.librariesMissing": {  };
  "error.reminder.libraryIdentityMissing": {  };
  "error.reminder.libraryIdentityFieldsInvalid": {  };
  "error.reminder.foreignDevice": {  };
  "error.reminder.deviceMismatch": {  };
  "error.reminder.revisionOverflow": {  };
  "error.reminder.recordCursorInvalid": {  };
  "error.reminder.originalRecordMissing": {  };
  "error.reminder.originalLibraryMissing": {  };
  "error.reminder.originalLibraryRootChanged": {  };
  "error.reminder.openTargetIdentityChanged": {  };
  "error.reminder.openLibraryChanged": {  };
  "error.reminder.reminderIdMissing": {  };
  "error.reminder.definitionMissing": {  };
  "error.reminder.triggerMissing": {  };
  "error.reminder.selectionChanged": {  };
  "error.reminder.liveTaskUnavailable": {  };
  "error.reminder.taskLocationUnavailable": {  };
  "error.reminder.taskLocationChanged": {  };
  "error.reminder.taskReferenceInvalid": {  };
  "error.reminder.taskLibraryMismatch": {  };
  "error.reminder.qualifiedTaskSourceMissing": {  };
  "error.reminder.savedObjectNotTask": {  };
  "error.reminder.savedTaskStatusInvalid": {  };
  "error.reminder.savedTaskStatusUnavailable": {  };
  "error.reminder.sessionUnavailable": {  };
  "error.reminder.dependencyConflict": {  };
  "error.reminder.inputGuardCountBudget": {  };
  "error.reminder.dependencyOutsideLibrary": {  };
  "error.reminder.inputParentChanged": {  };
  "error.reminder.inputByteOverflow": {  };
  "error.reminder.inputGuardByteBudget": {  };
  "error.reminder.inputChangedBeforeDecision": {  };
  "error.reminder.inputChangedDuringDecision": {  };
  "error.reminder.selectedRootMismatch": {  };
  "error.reminder.libraryChangedDuringSelection": {  };
  "error.reminder.librarySelectionMissing": {  };
  "error.reminder.subscriptionIdentityInvalid": {  };
  "error.reminder.subscriptionMissing": {  };
  "error.reminder.saveBeforeEnable": {  };
  "error.reminder.selectLibraryFirst": {  };
  "error.reminder.selectedLibraryDisabledOrChanged": {  };
  "error.reminder.notDue": {  };
  "error.reminder.requiresMissedSummary": {  };
  "error.reminder.attemptCounterOverflow": {  };
  "error.reminder.summaryMemberCountInvalid": {  };
  "error.reminder.summaryMemberNotMissed": {  };
  "error.reminder.summaryMemberDuplicate": {  };
  "error.reminder.summaryMemberHandled": {  };
  "error.reminder.summaryMemberEffectPossible": {  };
  "error.reminder.summaryAttemptCounterOverflow": {  };
  "error.reminder.permitAlreadyAdmitted": {  };
  "error.reminder.permitChanged": {  };
  "error.reminder.notificationMemberHandled": {  };
  "error.reminder.originalSelectionMissing": {  };
  "error.reminder.minuteEndedBeforeCall": {  };
  "error.reminder.definitionChanged": {  };
  "error.reminder.externalPermitAlreadyAdmitted": {  };
  "error.reminder.deliveryResultMismatch": {  };
  "error.reminder.unknownCannotBecomePreCallFailure": {  };
  "error.reminder.notificationCursorInvalid": {  };
  "error.reminder.originalMemberMissing": {  };
  "error.reminder.originalMemberLibraryMissing": {  };
  "error.reminder.osHistoryMismatch": {  };
  "error.reminder.originalEffectMissing": {  };
  "error.reminder.originalSummaryMemberMissing": {  };
  "error.reminder.activationInvalid": {  };
  "error.reminder.activationUnavailable": {  };
  "error.reminder.defaultConfigurationOccupied": {  };
  "error.reminder.minuteBoundaryMissing": {  };
  "error.reminder.mutationIdInvalid": {  };
  "error.reminder.mutationInputConflict": {  };
  "error.reminder.settingsChanged": {  };
  "error.reminder.settingsRevisionOverflow": {  };
  "error.reminder.taskNotEligible": {  };
  "error.reminder.readyDefinitionMissing": {  };
  "error.reminder.candidateChanged": {  };
  "error.reminder.libraryNotSelected": {  };
  "error.reminder.notEnabled": {  };
  "error.reminder.permitExpired": {  };
  "error.reminder.osNotificationMissing": {  };
  "error.reminder.temporalValueInvalid": {  };
  "error.reminder.savedFieldUnavailable": { field: string };
  "error.reminder.libraryIdentityChanged": {  };
  "error.reminder.savedTriggerUnavailable": {  };
  "error.reminder.scheduleTargetChanged": {  };
  "status.reminder.externalSubmissionUnknown": {  };
  "error.device.reminderRecordInvalid": {  };
  "error.device.recordInterrupted": { point: string };
  "error.reminder.stateVersionUnsupported": {  };
  "error.api.jsonDataInvalid": {  };
  "error.api.jsonSyntaxInvalid": {  };
  "error.api.jsonContentTypeRequired": {  };
  "error.api.requestBodyBudget": {  };
  "error.api.requestBodyUnavailable": {  };
  "error.localService.bindFailed": { port: string };
  "error.localService.documentEncodingFailed": {  };
  "error.core.originalScope.draft.retainedScopeDiffers": {  };
  "error.core.originalScope.draft.inputScopeDiffers": {  };
  "error.core.originalScope.draft.participantDiffers": {  };
  "error.core.originalScope.actor.unsupportedOriginalScope": {  };
  "error.core.originalScope.actor.noInputReferencesPlan": {  };
  "error.core.originalScope.actor.qualifiedLibraryRequired": {  };
  "error.core.originalScope.actor.proposalOwnerDiffers": {  };
  "error.core.originalScope.actor.fileSaveScopeDiffers": {  };
  "error.core.originalScope.actor.transactionOwnerDiffers": {  };
  "error.core.originalScope.actor.noInputRequiresEmptyCancelledFence": {  };
  "error.core.originalScope.actor.noInputMetadataBudget": {  };
  "error.core.originalScope.actor.fenceScopeChanged": {  };
  "error.core.originalScope.actor.fenceOutsideNamespace": {  };
  "error.core.originalScope.actor.fenceNamespaceInvalid": {  };
  "error.core.originalScope.actor.fenceNamespaceDiffers": {  };
  "error.core.originalScope.actor.fenceLeafInvalid": {  };
  "error.core.originalScope.actor.originalOwnerUnqualified": {  };
  "error.core.originalScope.actor.noInputBackupOwnerAbsent": {  };
  "error.core.originalScope.actor.unboundBackupOwnerDiffers": {  };
  "error.core.originalScope.actor.planInputOwnerDiffers": {  };
  "error.core.originalScope.creation.physicalResultUnavailable": {  };
  "error.core.originalScope.creation.originalNotRetained": {  };
  "error.core.originalScope.creation.originalNotCommittedCreation": {  };
  "error.core.originalScope.save.originalNotFileSave": {  };
  "error.core.originalScope.save.requestParticipantsDiffer": {  };
  "error.core.originalScope.save.frozenFingerprintDiffers": {  };
  "error.core.originalScope.save.syncOwnerDiffers": {  };
  "error.core.originalScope.save.planParticipantsOrReceiptInvalid": {  };
  "error.core.originalScope.operation.transactionIdentityOrKindDiffers": {  };
  "error.core.originalScope.operation.planResultContractUnsupported": {  };
  "error.core.originalScope.save.saveAsBirthUnavailable": {  };
  "error.core.originalScope.save.physicalIdentityMissing": {  };
  "error.core.originalScope.save.originalLibraryUnavailable": {  };
  "error.core.originalScope.save.physicalOwnerLibraryDiffers": {  };
  "error.core.originalScope.save.admittedLocationNotUnique": {  };
  "error.core.originalScope.save.physicalObjectDiffers": {  };
  "error.core.originalScope.save.deliveryOwnerOrScopeChanged": {  };
  "error.core.originalScope.backup.libraryIdentityDiffers": {  };
  "error.core.originalScope.backup.unqualifiedScopeDiffers": {  };
  "error.core.originalScope.backup.logicalPhysicalIdentityConflict": {  };
  "error.api.launchSessionUnavailable": {  };
  "error.core.captureDraft.qualifiedLibraryOwnerRequired": {  };
  "error.core.fileSaveScope.qualifiedMetadataBudgetExceeded": {  };
  "error.core.fileSaveScope.originalLibraryRootNotAbsolute": {  };
  "error.core.fileSaveScope.retainedInputScopeUnsupported": {  };
  "error.core.fileSaveScope.retainedFileSaveScopeUnsupported": {  };
  "error.core.fileSaveScope.originalLocatorContradictsAdmission": {  };
  "error.core.fileSaveScope.fileParentMissing": {  };
  "error.core.fileSaveScope.ancestorOwnerUnproven": {  };
  "error.core.fileSaveScope.physicalOwnerChanged": {  };
  "error.core.fileSaveScope.targetContradictsScope": {  };
  "error.core.history.retainedSaveDifferentScope": {  };
  "error.core.history.protectedDraftReadBudgetExceeded": {  };
  "error.core.history.restoreDifferentOwner": {  };
  "error.core.history.protectedDraftDifferentOwnerOrScope": {  };
  "error.core.journal.originalCommitEvidenceInvalid": {  };
  "error.core.originalDelivery.originalOpenFileUnavailable": {  };
  "error.core.originalDelivery.saveRetryDiffers": {  };
  "error.core.originalDelivery.physicalResultUnavailable": {  };
  "error.core.originalDelivery.producerMemberMismatch": {  };
  "error.core.sync.originalSetupEvidenceInvalid": {  };
  "error.reminder.summaryCooldownInvalid": {  };
  "error.reminder.summaryClockRollback": {  };
  "error.reminder.summaryOverflowInvalid": {  };
  "error.reminder.summaryPrepareCapacity": {  };
  "reminder.inAppOnly": {  };
  "error.core.backend.entryLeafRequired": {  };
  "error.core.backend.entryParentRequired": {  };
  "error.core.backend.privateRecordChanged": {  };
  "error.core.backend.privateNamespaceBudget": {  };
  "error.core.backend.unsupportedPrivateEntry": {  };
  "error.core.backend.committedStorageProfileUnsupported": {  };
  "error.core.backend.committedPlanMissing": {  };
  "error.core.backend.committedPlanChanged": {  };
  "error.core.backend.acceptedDecisionMissing": {  };
  "error.core.backend.committedNodeIdentityMissing": {  };
  "error.core.backend.committedBirthIncomplete": {  };
  "error.core.backend.committedObservationsMissing": {  };
  "error.core.backend.ambiguousRevisionFacts": {  };
  "error.core.backend.observationSetChanged": {  };
  "error.core.backend.resourceBirthIncomplete": {  };
  "desktop.cliServiceActive": {  };
  "error.engine.reason.nativeOriginNonuniqueOrUndisplayed": {  };
  "capture.createdDocumentDeliveryRequired": {  };
  "history.finishDelivery": {  };
  "history.deliveryFinished": {  };
  "history.recoveryIssuePrefix": {  };
  "historyState.finishCommittedDeliveryRequired": {  };
  "hostedHistoryState.committedReceiptMismatch": {  };
  "hostedHistoryState.committedStatusCannotRegress": {  };
  "hostedHistoryState.committedResultIncomplete": {  };
  "hostedHistoryState.uncommittedResultRejected": {  };
  "hostedHistory.recoveryIssuePrefix": {  };
  "knowledge.committedDeliveryPending": {  };
  "knowledge.committedStatusMismatch": {  };
  "libraryTrash.committedStatusCannotRegress": {  };
  "libraryTrash.statusContractMismatch": {  };
  "libraryTrash.originalEnded": {  };
  "shell.originalCommittedReceiptRequired": {  };
  "shell.committedBodyChanged": {  };
  "shell.createdDocumentNotDelivered": {  };
  "shell.restoreCommittedCurrentSessionChanged": {  };
  "shell.deliverySessionChanged": {  };
  "shell.compareOriginalBuffer": {  };
  "shell.originalCurrentObjectUnreadable": {  };
  "shell.createdNodeIdentityRequired": {  };
  "shell.createdNodeAlreadyOpenPending": {  };
  "shell.saveAwaitingConfirmationEllipsis": {  };
  "shell.originalHistoryRestorePending": {  };
  "shell.saveAsDeliveryEndedState": {  };
  "shell.saveAsDeliveryPendingState": {  };
  "shell.inspectOriginalSaveAs": {  };
  "shell.endSaveAsDelivery": {  };
  "shell.originalNoteCreationPending": {  };
  "shell.libraryExactDeliveryPending": {  };
  "shell.noteOriginalDeliveryPending": {  };
  "shell.checkOriginalOperationSentence": {  };
  "shell.originalFileSessionUnavailable": {  };
  "shell.historyRestoreBeforeSave": {  };
  "shell.saveAsOriginalPhysicalDeliveryPending": {  };
  "shell.saveAsDeliverySessionChanged": {  };
  "shell.laterDeliverySessionChanged": {  };
  "shell.originalCommitReadUnavailable": {  };
  "shell.originalSaveAsFactTitle": {  };
  "shell.originalSaveAsFactHelp": {  };
  "shell.confirmedSaveAsRequiredToEnd": {  };
  "shell.saveStateChangedOriginalRetained": {  };
  "shell.saveAsDeliveryEndedNotice": {  };
  "queryDefinition.periodCommittedReceiptRequired": {  };
  "queryDefinition.periodDocumentDeliveryRequired": {  };
  "originalOperation.deliveryErrorInvalid": {  };
  "originalOperation.applicableCommittedReceiptRequired": {  };
  "fileSave.invalidOriginalReceipt": {  };
  "libraryCreation.originalReceiptInvalid": {  };
  "libraryCreation.deliveryErrorInvalid": {  };
  "libraryCreation.committedDeliveryPendingPrefix": {  };
  "libraryCreation.committedStatusMismatch": {  };
  "libraryCreation.recoveryProtocolInvalid": {  };
  "workspaceTools.importCommittedStatusMismatch": {  };
  "workspaceTools.resourceImportDeliveryPending": {  };
  "workspaceTools.originalImportEnded": {  };
  "workspaceTools.originalImportPending": {  };
  "workspaceTools.originalImportResultPending": {  };
  "shell.createdReturnForOriginalDelivery": { name: string };
  "shell.originalSaveAsCommit": { operationId: string };
  "error.export.docx.math.spacingWidthApproximate": { width: string };
  "error.export.docx.math.spacingWidthUnspecified": {  };
  "error.export.docx.math.argumentMissing": { element: string };
  "error.export.docx.math.fractionLineWidthUnsupported": {  };
  "error.export.docx.math.accentLimitUnsupported": {  };
  "error.export.docx.math.accentLowerUpperUnsupported": {  };
  "error.export.docx.math.multipleSeparatorsUnsupported": {  };
  "error.export.docx.math.matrixRowUnsupported": {  };
  "error.export.docx.math.matrixCellUnsupported": {  };
  "error.export.docx.math.structureUnsupported": { element: string };
  "error.export.docx.math.variantUnsupported": { variant: string };
  "error.export.xlsx.relationshipPartNameInvalid": {  };
  "capture.uniqueTargetRequired": {  };
  "capture.schemaRequired": {  };
  "capture.deliveryUnavailable": {  };
  "capture.surfaceAddressInvalid": {  };
  "proofreading.ruleScopeSupported": {  };
  "proofreading.ruleScopeInapplicable": {  };
  "proofreading.ruleScopeUnknown": {  };
  "proofreading.ruleDependencyMissing": {  };
  "editor.savedProposalChanged": {  };
  "editor.retiredSaveBasisRejected": {  };
  "editor.closeRecoveryFrozen": {  };
  "editor.closeBodyFrozen": {  };
  "editor.closeInsertionFrozen": {  };
  "hostedEditor.saveInputUnsettled": {  };
  "hostedEditor.saveEditorChanged": {  };
  "hostedShell.saveReceiptBasisMismatch": {  };
  "hostedShell.captureBodyRecoveryRejected": {  };
  "hostedShell.bodySaveOperationMissing": {  };
  "hostedShell.formCopyOnly": {  };
  "shell.closePreparationFrozen": {  };
  "shell.closeAuthorInputPending": {  };
  "shell.closeNewInputAfterDraft": {  };
  "shell.closeRecoveryUnconfirmed": {  };
  "shell.closeBasisChanged": {  };
  "shell.closeRecoveryWriteFrozen": {  };
  "shell.closeDocumentSwitchFrozen": {  };
  "shell.closeLateOpenFrozen": {  };
  "shell.closeSaveFrozen": {  };
  "error.core.backend.sourceDescendantPlacementChanged": {  };
  "error.core.captureDraft.captureRawAuthorProofRevisionDiffers": {  };
  "error.core.captureDraft.retiredCaptureProofIdentityOrRevisionDiffers": {  };
  "error.core.captureDraft.captureRawInputAddressIsInvalid": {  };
  "error.core.captureDraft.captureLiveRawInputAddressIsDuplicated": {  };
  "error.core.captureDraft.captureRetiredRawIdentityIsDuplicated": {  };
  "error.core.captureDraft.captureAuthorProvenanceIsInvalid": {  };
  "error.core.captureDraft.captureAuthorInputAddressIsInvalid": {  };
  "error.core.captureDraft.captureAuthorInputAddressIsDuplicated": {  };
  "error.core.captureDraft.captureRetiredAuthorIdentityIsDuplicated": {  };
  "error.core.captureDraft.captureTopLevelAuthorIdentityIsDuplicated": {  };
  "error.core.captureDraft.captureAuthorProofRevisionDiffersFromRetainedInput": {  };
  "error.core.captureDraft.captureMetadataPrefixIsTruncated": {  };
  "error.core.captureDraft.captureVersionMustFollowScope": {  };
  "error.core.captureDraft.captureVersionMustBeTheSecondField": {  };
  "error.core.captureDraft.captureVersionMetadataIsInvalid": {  };
  "error.core.captureDraft.captureVersionRequiresAnUnsignedInteger": {  };
  "error.core.captureDraft.captureHasNoOriginalResultToDeliver": {  };
  "error.core.captureDraft.captureResultDiffersFromItsOriginalPendingRequest": {  };
  "error.core.captureDraft.originalCaptureRequestHasNoMatchingCanonicalPlan": {  };
  "error.core.captureDraft.unassignedCaptureCannotDeliverALibraryResult": {  };
  "error.core.captureDraft.captureHasNoOriginalLibraryTarget": {  };
  "error.core.captureDraft.hostedResultDeliveryRequiresItsActorWrapper": {  };
  "error.core.captureDraft.originalCaptureLibraryIsUnavailable": {  };
  "error.core.captureDraft.originalCapturePlanIsUnavailable": {  };
  "error.core.captureDraft.originalCaptureIsNotANodeTransaction": {  };
  "error.core.captureDraft.originalCaptureResultBelongsToAnotherKindOrLibrary": {  };
  "error.core.captureDraft.captureHasNoOriginalTarget": {  };
  "error.core.captureDraft.captureOriginalSlotDiffers": {  };
  "error.core.captureDraft.captureChangedBeforeOwnerInputPersistencePreserveBothInputs": {  };
  "error.core.captureDraft.captureChangedBeforePrivateProposalCheckpointQueryTheOriginalMutationAnd": {  };
  "error.core.captureDraft.originalFullInputMutationIdentityIsInvalid": {  };
  "error.core.captureDraft.noOriginalCaptureAttempt": {  };
  "error.core.captureDraft.captureOriginalOperationDiffers": {  };
  "error.core.captureDraft.captureOriginalActorSlotIsUnavailable": {  };
  "error.core.captureDraft.captureOriginalOperationIsStillUnknown": {  };
  "error.core.captureDraft.captureOriginalOperationIsNotTerminal": {  };
  "error.core.captureDraft.captureTargetIsUnavailable": {  };
  "error.core.captureDraft.captureOperationIsNotANewNoteTransaction": {  };
  "error.core.captureDraft.captureOriginalOperationBelongsToAnotherTargetOrKind": {  };
  "error.core.captureDraft.captureOriginalFenceBelongsToAnotherRequest": {  };
  "error.core.captureDraft.ownerOnlyRecoveryIsNotACompleteFormAcknowledgement": {  };
  "error.core.deviceState.clientPreferencesDisappearedDuringDeviceQualification": {  };
  "error.core.draftRecovery.draftLacksSupportedOriginalMetadataOriginalBytesRemainUnchanged": {  };
  "error.core.draftRecovery.draftInputProducerIsNotCanonical": {  };
  "error.core.draftRecovery.theActualSourceBasisChangedBeforeRecoveryContinuation": {  };
  "error.core.draftRecovery.theReviewedRecoveryRecordIsAbsent": {  };
  "error.core.draftRecovery.reviewTheCompleteCurrentRecoveryRecordAgain": {  };
  "error.core.draftRecovery.thisRecoveryRecordHasNoTransferableProducer": {  };
  "error.core.draftRecovery.thisSessionAlreadyAcknowledgedIndependentInput": {  };
  "error.core.draftRecovery.theOriginalInputProducerStillHasALiveCoreSession": {  };
  "error.core.draftRecovery.expectedSourceDigestIsNotCanonical": {  };
  "error.core.draftRecovery.theDocumentBaseChanged": {  };
  "error.core.draftRecovery.theCompleteDraftChangedDuringReadback": {  };
  "error.core.draftRecovery.thisInputProducerHasNoAcknowledgedDraft": {  };
  "error.core.draftRecovery.thePersistedDraftDoesNotContainThePreparedInput": {  };
  "error.core.draftRecovery.draftProducerDiffers": {  };
  "error.core.draftRecovery.draftOriginalInputScopeOrPhysicalIdentityDiffers": {  };
  "error.core.draftRecovery.draftMetadataChangedDuringItsQualifiedRead": {  };
  "error.core.history.protectedDraftMetadataChangedDuringItsQualifiedRead": {  };
  "error.core.history.originalRestoreExceeds128ProtectedDraftRecords": {  };
  "error.core.history.originalRestorePhysicalOwnerIsMissing": {  };
  "error.core.history.originalProtectedDraftIsMissing": {  };
  "error.core.history.protectedDraftByteCountOverflow": {  };
  "error.core.history.originalProtectedDraftsExceed16MiB": {  };
  "error.core.hosted.actorRecordHasNoSupportedOriginalMetadataOriginalBytesRemainUnchanged": {  };
  "error.core.hosted.invalidOriginalActorMetadata": {  };
  "error.core.hosted.theOriginalOperationResourceDiffers": {  };
  "error.core.hosted.theOriginalUnboundInputDoesNotBelongToTheTrustedActor": {  };
  "error.core.hosted.actorRecordMetadataChangedDuringItsQualifiedRead": {  };
  "error.core.hostedDefinition.definitionAdmissionMetadataIsMissing": {  };
  "error.core.hostedDefinition.invalidDefinitionAdmissionActor": {  };
  "error.core.hostedDefinition.definitionAdmissionMetadataChangedDuringItsQualifiedRead": {  };
  "error.core.hostedDefinition.definitionAdmissionReferencesAnotherPlanKind": {  };
  "error.core.hostedDestination.originalUniqueChildCapabilityIsUnavailable": {  };
  "error.core.hostedDestination.originalUniqueChildEvidenceExceedsItsByteBudget": {  };
  "error.core.hostedDestination.uniqueChildMemberMetadataExceedsItsBudget": {  };
  "error.core.hostedDestination.uniqueChildMemberBudgetIsExhausted": {  };
  "error.core.hostedDestination.retainedUniqueChildMembersExceedTheConfiguredBudget": {  };
  "error.core.hostedLibrary.incompletePrivateMetadataPrefix": {  };
  "error.core.hostedLibrary.invalidPrivateMetadataSeparator": {  };
  "error.core.hostedLibrary.privateRecordLacksTheRequiredOrderedOriginalMetadataOriginalBytesRemain": {  };
  "error.core.hostedLibrary.invalidPrivateMetadataValue": {  };
  "error.core.hostedLibrary.privateMetadataValueExceedsItsBudget": {  };
  "error.core.hostedLibrary.qualifiedPrivateRecordExceedsItsBodyBudget": {  };
  "error.core.hostedLibrary.actorProducerMetadataDiffers": {  };
  "error.core.hostedLibraryTests.exactOriginalResourceDiffers": {  };
  "error.core.lib.anotherProposalArrivedAfterThisRecoveryViewReopenAndCompareThe": {  };
  "error.core.lib.theOriginalLibraryActivationDoesNotIdentifyItsRetainedDecision": {  };
  "error.core.operations.theOpenedSourceObjectWasReplaced": {  };
  "error.core.operations.previewInputIsOutsideItsActualRoot": {  };
  "error.core.operations.previewPathIsNotUnicode": {  };
  "error.core.operations.previewInputPathsAreNotUnique": {  };
  "error.core.operations.theOpenedSourceIsOutsideItsActualRoot": {  };
  "error.core.operations.previewInputExceedsTheComplete64MiBBudget": {  };
  "error.core.operations.theOpenedSourceObjectChangedDuringCapture": {  };
  "error.core.fieldWire.incompleteFieldContainsDuplicateOrInvalidNativeMembers": {  };
  "error.core.fieldWire.incompleteFieldContainsUnknownOrMissingNativeMembers": {  };
  "error.core.fieldWire.nativeScalarInputMustBeAString": {  };
  "error.core.fieldWire.incompleteJSONEscape": {  };
  "error.core.fieldWire.invalidUTF16Escape": {  };
  "error.core.fieldWire.invalidJSONStringEscape": {  };
  "error.core.fieldWire.incompleteFieldIsNotAClosedNativeValue": {  };
  "error.core.fieldWire.nativeFieldKindIsMissing": {  };
  "error.core.fieldWire.nativeFieldKindMustBeAnIdentifier": {  };
  "error.core.fieldWire.nativeBooleanIsInvalid": {  };
  "error.core.fieldWire.incompleteNativeScalarHasNoExactOriginalControlAddress": {  };
  "error.core.fieldWire.nativeListIsInvalid": {  };
  "error.core.fieldWire.nativeRecordIsInvalid": {  };
  "error.core.fieldWire.nativeMemberIdentifiersMustBeCompleteRetainUnfinishedKeyInputSeparately": {  };
  "error.core.fieldWire.nativeRecordKeysAreDuplicated": {  };
  "error.core.fieldWire.incompleteFieldHasAnUnknownNativeKind": {  };
  "error.core.fieldWire.incompleteFieldWireIsInvalidJSON": {  };
  "error.core.fieldWire.aCompleteNativeFieldMustUseValidState": {  };
  "error.core.adopt.originalWorkspaceControlIsUnavailable": {  };
  "error.core.apply.theOriginalRetiredSourceIsUnavailable": {  };
  "error.core.apply.incomingFileEscapedRoot": {  };
  "error.core.replica.capturedReplicaFileDisappeared": {  };
  "error.core.replica.publicationLacksItsDurableCommitOrder": {  };
  "error.core.replica.replicaEventLacksCommitOrder": {  };
  "error.core.store.existingImmutableRecordDiffers": {  };
  "error.api.captureApi.theRetainedDeviceIdentityIsNotQualifiedForThisCoreProfile": {  };
  "error.api.captureApi.onlyAnAuthorRecoveryCheckpointIsDurableQueryTheOriginalOperation": {  };
  "error.api.captureApi.noDurableOriginalCaptureRequest": {  };
  "error.api.captureApi.thisRouteOnlyDispatchesTheOriginalLocalCaptureRequest": {  };
  "error.api.captureApi.originalTargetMovedAfterFreezingRetainAndSettleThisOriginalAttempt": {  };
  "error.api.dataApi.schemaSerializationFailed": {  };
  "error.api.dataApi.theOriginalCaptureSchemaIdentityOrShapeChangedRawInputIs": {  };
  "error.api.dataApi.typedCaptureRequiresItsOriginalSchemaIdentityAndSemanticDigest": {  };
  "error.api.desktopApi.theActualDesktopStatusIsUnavailable": {  };
  "error.api.desktopApi.theExactOriginalSessionIDIsRequired": {  };
  "error.api.knowledgeApi.templateSettingsCouldNotBeEncoded": {  };
  "error.api.lib.sessionLocationsAreUnavailable": {  };
  "error.api.lib.sessionRenderProjectionsAreUnavailable": {  };
  "error.api.lib.sessionEditorProjectionsAreUnavailable": {  };
  "error.api.mod.ownerHeaderExceedsItsFixedBudget": {  };
  "error.api.mod.ownerHeaderLengthIsInvalid": {  };
  "error.api.mod.ownerBodyLengthCannotBeRepresented": {  };
  "error.api.mod.ownerBodyExceedsItsFixedBudget": {  };
  "error.api.windows.theOwnerResultDoesNotMatchTheOriginalRequest": {  };
  "error.api.windows.theVerifiedOwnerHandshakeDoesNotMatchThisPhysicalProfileAnd": {  };
  "error.api.windows.localListenerHasNoPort": {  };
  "error.api.windows.localOwnerCredentialIsUnavailable": {  };
  "error.api.windows.ownerRoleAndLocalServiceAuthorityDiffer": {  };
  "error.api.windows.hostResultExceedsTheFixedOutputBudget": {  };
  "error.api.windows.hostedOwnerHasNoLocalBusinessBridge": {  };
  "error.api.windows.localAuthorityIsUnavailable": {  };
  "error.api.windows.unknownLocalOperation": {  };
  "error.api.windows.originalReplyExceedsTheFixedOutputBudget": {  };
  "error.api.windows.hostedOwnerAcceptsOnlyItsExactLifecycleControl": {  };
  "error.api.windows.hostControlDoesNotAcceptBusinessOrSecretBytes": {  };
  "error.api.windows.secretSidebandIsForbiddenForThisOperation": {  };
  "error.api.windows.transientSyncCredentialIsMissing": {  };
  "error.api.windows.syncPureInputIsInvalid": {  };
  "error.api.windows.syncConnectionPureInputIsMissing": {  };
  "error.api.windows.syncPureInputCannotContainCredentials": {  };
  "error.api.windows.credentialIsNotASCII": {  };
  "error.api.structure.theOriginalCreationOperationIDMustBeACanonicalUUID": {  };
  "error.api.structure.authorizedStructureSourcesExceedThe5000MemberBudget": {  };
  "error.api.mod.theOriginalNotificationDeviceIsNotCurrent": {  };
  "error.api.mod.theOriginalNotificationAddressDiffers": {  };
  "error.api.mod.theOriginalStartupDeviceIsNotCurrent": {  };
  "error.api.mod.theExactPreparedCaptureRecordDiffers": {  };
  "error.api.scheduler.theDesktopStoppedAcceptingNotificationSubmissions": {  };
  "error.api.capture.captureRequestKindDiffers": {  };
  "error.api.capture.theOriginalCaptureRequestContainsUnfinishedAuthorInputOriginalTextAnd": {  };
  "error.api.members.authorizedStructureMembersExceedThe5000MemberBudget": {  };
  "error.capture.versionUnsupported": { actual: string; expected: string };
  "error.sync.nativeCompileUnqualified": {  };
  "error.capture.fieldIdentityRequired": { field: string };
  "error.core.existingProfilePhysicalIdentityChanged": {  };
  "error.core.existingProfileDeviceIdentityChanged": {  };
  "error.api.data.frozenRequestInvalid": {  };
  "error.notification.preparationFailed": {  };
  "error.notification.submissionUnknown": {  };
  "error.api.remoteSync.ownerClosing": {  };
  "error.api.recognition.ownerClosing": {  };
  "error.api.sync.nativeValidationNoteBudget": {  };
  "error.api.sync.nativeInputMissing": {  };
  "error.api.sync.nativeValidationWorkerBudget": {  };
  "error.api.sync.nativeValidationTimedOut": {  };
  "error.api.sync.nativeResultInvalid": {  };
  "error.api.sync.nativeProductsInvalid": {  };
  "error.api.sync.nativeProductByteBudget": {  };
  "error.api.worker.deadline": {  };
  "error.api.worker.inputBudget": {  };
  "error.api.worker.nonzeroExit": {  };
  "error.api.worker.outputRejected": {  };
  "error.api.worker.supervisionLost": {  };
  "error.api.worker.setupFailed": {  };
  "error.api.worker.inputEncoding": {  };
  "error.api.worker.cancelled": {  };
  "error.api.worker.transportFailed": {  };
  "error.api.worker.streamBudget": {  };
  "error.api.worker.processExitUnknown": {  };
  "error.api.broker.originalResultUnknown": {  };
  "error.core.posix.pathOutsideRoot": {  };
  "error.core.posix.privilegeBoundaryRequired": {  };
  "error.core.posix.namespaceTraversal": {  };
  "error.core.posix.sourceBasenameRequired": {  };
  "error.core.posix.movingBasenameRequired": {  };
  "error.core.posix.relativeTraversal": {  };
  "error.core.posix.movingParentRequired": {  };
  "error.core.posix.directoryParentRequired": {  };
  "error.core.posix.privateTraversal": {  };
  "error.core.posix.outputParentRequired": {  };
  "error.core.posix.pathTraversal": {  };
  "error.core.posix.createdParentRequired": {  };
  "error.core.posix.enrollmentUuidRequired": {  };
  "error.core.posix.outputBasenameRequired": {  };
  "error.core.posix.ordinaryEntryRequired": {  };
  "dataPanel.discardAllFormChanges": {  };
  "queryEdit.discardAllFieldInputs": {  };
  "desktop.residentEnabled": {  };
  "capture.savedDrafts": {  };
  "capture.refreshDrafts": {  };
  "capture.startOtherDraft": {  };
  "capture.newDraftHelp": {  };
  "capture.retainedDraft": {  };
  "capture.unselectedTarget": {  };
  "workspaceRibbon.label": {  };
  "workspaceRibbon.file": {  };
  "workspaceRibbon.home": {  };
  "workspaceRibbon.insert": {  };
  "workspaceRibbon.knowledge": {  };
  "workspaceRibbon.review": {  };
  "workspaceRibbon.view": {  };
  "workspaceRibbon.collapse": {  };
  "workspaceRibbon.expand": {  };
  "localChrome.files": {  };
  "localChrome.document": {  };
  "localChrome.preferences": {  };
  "localChrome.panes": {  };
  "localChrome.blocks": {  };
  "localChrome.note": {  };
  "localChrome.exchange": {  };
  "localChrome.library": {  };
  "localChrome.objects": {  };
  "localChrome.review": {  };
  "localChrome.navigation": {  };
  "localChrome.history": {  };
  "localChrome.text": {  };
  "localChrome.content": {  };
  "localChrome.annotations": {  };
  "hostedChrome.editing": {  };
  "hostedChrome.format": {  };
  "hostedChrome.content": {  };
  "hostedChrome.inspector": {  };
  "hostedChrome.navigation": {  };
  "hostedChrome.files": {  };
  "hostedChrome.library": {  };
  "hostedChrome.settings": {  };
  "hostedChrome.note": {  };
  "hostedChrome.knowledge": {  };
  "hostedChrome.review": {  };
  "hostedChrome.preview": {  };
  "personalInput.editCopy": {  };
  "personalInput.copyEditorTitle": {  };
  "personalInput.copyEditorLabel": {  };
  "personalInput.finishCopy": {  };
  "personalInput.copyActiveFinishFirst": {  };
  "personalInput.copyChanged": {  };
  "personalInput.copyOnlyCannotRestore": {  };
  "personalInput.copyFinished": {  };
}
export type MessageParameterTypes = Readonly<Record<string, "text" | "integer">>;
export const messageParamsByNamespace: Readonly<Record<string, Readonly<Record<string, MessageParameterTypes | null>>>> = {
  "home": {
    "captureCheckpoint": null,
    "title": null,
    "captureInbox": null,
    "reviews": null,
    "loading": null,
    "emptyInbox": null,
    "emptyReviews": null,
    "reviewPartial": null,
    "more": null,
    "refresh": null
  },
  "librarySearch": {
    "title": null,
    "more": null,
    "run": null,
    "query": null,
    "searching": null,
    "partial": null,
    "heading": null,
    "body": null,
    "field": null,
    "annotation": null,
    "noteTitle": null,
    "link": null,
    "quote": null
  },
  "workspaceViews": {
    "currentDocumentGraph": null,
    "parentFolder": null,
    "files": null,
    "nodes": null,
    "outline": null,
    "timeline": null,
    "search": null,
    "calendar": null,
    "people": null,
    "followDocument": null,
    "pinnedFolder": null,
    "chooseNode": null,
    "extensionsPending": null,
    "nodeGraph": null,
    "refresh": null,
    "openResource": null,
    "nodeSearch": null,
    "resourceScope": null
  },
  "heading": {
    "waitForCurrentProjection": null,
    "openDocumentForOutline": null,
    "outlineBasisChanged": null,
    "generatedItemSourceUnavailable": null,
    "outlineMatchCount": {
      "p0": "integer"
    },
    "outlineEntrySummary": {
      "p0": "text",
      "p1": "integer",
      "p2": "integer"
    },
    "searchOutline": null,
    "outlineSearchPlaceholder": null,
    "outlineSearchKeys": null,
    "itemNotVisibleInReading": null,
    "outlineList": null,
    "mindMap": null,
    "headingsAndCaptions": null,
    "headingsOnly": null,
    "captionsOnly": null,
    "itemKindHeading": null,
    "itemKindFigure": null,
    "itemKindTable": null,
    "itemKindEquation": null,
    "itemKindCode": null,
    "itemKindCaption": null,
    "readOnlyStructure": null,
    "refreshNativeHeadings": null,
    "wholeDocument": null,
    "selectedSubtree": null,
    "displayDepth": null,
    "allLevels": null,
    "oneLevel": null,
    "twoLevels": null,
    "threeLevels": null,
    "sixLevels": null,
    "expandAll": null,
    "searchHeadings": null,
    "searchPlaceholder": null,
    "find": null,
    "previousMatch": null,
    "nextMatch": null,
    "matchCount": {
      "p0": "integer"
    },
    "scopeSummary": {
      "p0": "text",
      "p1": "integer"
    },
    "subtree": {
      "p0": "text"
    },
    "unconfirmedCoverage": null,
    "truncated": null,
    "canvasLimit": {
      "p0": "integer"
    },
    "rootDescendants": {
      "p0": "integer"
    },
    "levelAndDescendants": {
      "p0": "integer",
      "p1": "integer",
      "p2": "integer"
    },
    "goToHeading": null,
    "generatedNoAuthorAddress": null,
    "navigateExactNativeRange": null,
    "documentRoot": null,
    "edgeLabel": {
      "p0": "text",
      "p1": "text"
    },
    "layoutOnly": null,
    "itemSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "integer",
      "p3": "integer"
    },
    "expandBranch": null,
    "collapseBranch": null,
    "goTo": null,
    "documentRootLabel": null
  },
  "workPanel": {
    "cancelled": null,
    "label": null,
    "problems": null,
    "tasks": null,
    "results": null,
    "collapse": null,
    "expand": null,
    "resize": null,
    "resizeHint": null,
    "height": {
      "p0": "integer"
    },
    "status": {
      "p0": "integer",
      "p1": "integer",
      "p2": "integer"
    },
    "tabCount": {
      "p0": "text",
      "p1": "integer"
    },
    "problemsEmpty": null,
    "tasksEmpty": null,
    "resultsEmpty": null,
    "running": null,
    "waiting": null,
    "failed": null,
    "succeeded": null,
    "error": null,
    "warning": null,
    "info": null,
    "progress": {
      "p0": "integer"
    },
    "preferenceUnavailable": null
  },
  "workActivity": {
    "details": null,
    "originalUnavailable": null
  },
  "navigationLayout": {
    "restorePaneWidths": null,
    "preferenceNotPersistent": null,
    "restorePanelLayout": null,
    "resizeKeyboardHint": null,
    "resizeLibraryNavigation": null,
    "resizeInspector": null,
    "pixelWidth": {
      "p0": "text"
    },
    "collapseNavigation": null,
    "showNavigation": null
  },
  "workspaceDock": {
    "leftSidebar": null,
    "rightSidebar": null,
    "viewActions": null,
    "collapseGroup": null,
    "expandGroup": null,
    "maximizeGroup": null,
    "restoreGroups": null,
    "hideView": null,
    "moveLeft": null,
    "moveRight": null,
    "splitAbove": null,
    "splitBelow": null,
    "previousGroup": null,
    "nextGroup": null,
    "mergePrevious": null,
    "mergeNext": null,
    "resetLayout": null,
    "waitComposition": null,
    "emptySide": null,
    "groupResize": null,
    "resizeHint": null
  },
  "numberingPanel": {
    "effectiveSettings": null,
    "followNativeDocument": null,
    "personalDefaultShown": null,
    "personalDefaultHidden": null,
    "previewOrCompositionPending": null,
    "nativeRuleNotLosslesslyEditable": null,
    "checkStartLevelExclusions": null,
    "cannotPrepareRuleOrInput": null,
    "bodyPermissionOrInputChanged": null,
    "viewCurrentPreviewFirst": null,
    "dialogLabel": null,
    "title": null,
    "personalVisibility": null,
    "followPersonalDefault": null,
    "showPersonalNumbers": null,
    "hidePersonalNumbers": null,
    "showPersonalNumbersByDefault": null,
    "documentScheme": null,
    "noNumbering": null,
    "decimalHierarchy": null,
    "chineseHierarchy": null,
    "documentStart": null,
    "documentMaxLevel": null,
    "excludedLabelPlaceholder": null,
    "documentExcludedLabels": null,
    "finishCompositionFirst": null,
    "previewDocumentNumbering": null,
    "applyDocumentDraftChange": null,
    "appliedToNativeDraft": null,
    "inputUnapplied": null,
    "noteOrReadPermissionChanged": null,
    "endnoteModulePreviewHint": null,
    "complexRuleRetained": {
      "p0": "text"
    },
    "unknownRule": null,
    "nativeChangePreview": null,
    "exactSourceComparison": null,
    "personalDisplay": null,
    "personalDisplayDescription": null,
    "documentNativeOverride": null,
    "documentNumberingDescription": null
  },
  "nodeContents": {
    "childNodes": null,
    "album": null,
    "files": null,
    "emptySection": null,
    "showMore": null,
    "resourceUnavailable": null,
    "readOnlyResource": null,
    "preferencePersistenceFailed": null,
    "exactParentMissing": null,
    "sortLabel": null,
    "nameOrder": null,
    "pathOrder": null,
    "authoredOrder": null,
    "thumbnailsLabel": null,
    "summariesLabel": null,
    "densityLabel": null,
    "resetPreferences": null,
    "selectedActions": null,
    "selectEntryLabel": {
      "p0": "text"
    },
    "bodyEntryUnsupported": null,
    "directoryKind": null,
    "preview": null,
    "summaryUnavailable": null,
    "thumbnailBasisMissing": null,
    "thumbnailAuthorityMissing": null,
    "moveDown": null,
    "moveLabel": {
      "p0": "text",
      "p1": "text"
    },
    "noFilterMatch": null,
    "emptyNode": null,
    "authoredOrderHelp": null,
    "personalOrderHelp": null,
    "parentRegistrationRequired": null,
    "orderScopeIncomplete": null,
    "originalOrderStatus": {
      "p0": "text",
      "p1": "text"
    },
    "inspectOriginalOrder": null,
    "retryOriginalPrepare": null,
    "confirmOriginalChanges": null,
    "cancelOriginalPlan": null,
    "finishOriginalOperation": null,
    "orderReceiptMismatch": null,
    "orderCommitted": null,
    "orderDialogTitle": null,
    "unavailableStableObject": null,
    "parentSummary": {
      "p0": "text"
    },
    "orderWriteScopeHelp": null,
    "originalOrderHeading": null,
    "proposedOrderHeading": null,
    "planChangeSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "integer"
    },
    "checkOriginalPlan": null,
    "retainWithoutCommit": null,
    "commitOriginalOrder": null,
    "prepareOrder": null,
    "originalChanged": null,
    "parentBasisChanged": null,
    "parentReceiptMismatch": null,
    "preferenceRecoveryFailed": null,
    "recoveryBlocked": {
      "p0": "text"
    }
  },
  "inventory": {
    "resourceNotListed": null,
    "resourceReadChanged": null,
    "resourceVersionChanged": null,
    "pathUnavailable": {
      "path": "text"
    },
    "directoryEnumerationCapped": {
      "path": "text"
    },
    "entriesCapped": null,
    "blockedObjectSkipped": {
      "path": "text"
    },
    "sourceBudgetReached": null,
    "rulesJsonRequired": null,
    "rulesFormatUnsupported": null,
    "rulesArrayMissing": {
      "array": "text"
    },
    "rulesPathInvalid": {
      "array": "text"
    },
    "rulesPathUnsupported": {
      "path": "text"
    },
    "rulesInvalid": null
  },
  "timeline": {
    "details": null,
    "scope": null,
    "retry": null
  },
  "app": {
    "title": null,
    "hostedTitle": null
  },
  "locale": {
    "label": null,
    "zhCN": null,
    "enUS": null,
    "unsaved": null,
    "unavailable": null,
    "catalogUnavailable": null,
    "reloadSaved": null
  },
  "common": {
    "save": null,
    "cancel": null,
    "close": null,
    "retry": null,
    "open": null,
    "unknown": null,
    "unavailable": null,
    "originalDiagnostic": null,
    "operation": {
      "operationId": "text"
    },
    "confirmOriginalOperation": null,
    "refresh": null
  },
  "desktop": {
    "library": null,
    "capture": null,
    "showLibrary": null,
    "exit": null,
    "resident": null,
    "loginStartup": null,
    "openInterface": null,
    "unsavedClose": null,
    "waitingForInput": null,
    "startupDisabled": null,
    "startupRequestFailed": null,
    "startupManaged": null,
    "preferenceUpdateFailed": null,
    "sessionAlreadyAdopted": null,
    "sessionReleaseFailed": {
      "sessionId": "text"
    },
    "cliServiceActive": null,
    "residentEnabled": null
  },
  "capture": {
    "title": null,
    "body": null,
    "target": null,
    "saveClose": null,
    "saveNext": null,
    "openNote": null,
    "saved": null,
    "persisting": null,
    "pending": null,
    "closeRetained": null,
    "name": null,
    "authorTitle": null,
    "parent": null,
    "selectTarget": null,
    "keepClose": null,
    "advanced": null,
    "recoveryCurrent": null,
    "recoveryPending": null,
    "discardRecovery": null,
    "discardRecoveryHelp": null,
    "recoveryFieldAddress": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "restoreDraft": null,
    "newDraft": null,
    "rawRetained": null,
    "targetRequired": null,
    "plain": null,
    "markup": null,
    "bodyMode": null,
    "confirmOriginal": null,
    "draftSaved": null,
    "createdDocumentDeliveryRequired": null,
    "uniqueTargetRequired": null,
    "schemaRequired": null,
    "deliveryUnavailable": null,
    "surfaceAddressInvalid": null,
    "savedDrafts": null,
    "refreshDrafts": null,
    "startOtherDraft": null,
    "newDraftHelp": null,
    "retainedDraft": null,
    "unselectedTarget": null
  },
  "reminder": {
    "label": null,
    "activationTitle": null,
    "activationEmpty": null,
    "activationLimited": null,
    "activationTask": {
      "p0": "integer"
    },
    "hostStatus": null,
    "hostStatusLoading": null,
    "hostStatusUnavailable": null,
    "desktopInactive": null,
    "notificationUnavailable": null,
    "notificationUnknown": null,
    "notificationEnabled": null,
    "notificationDisabledForApplication": null,
    "notificationDisabledForUser": null,
    "notificationDisabledByPolicy": null,
    "notificationDisabledByManifest": null,
    "schedulingInactive": null,
    "schedulingRunning": null,
    "schedulingPaused": null,
    "schedulingRestricted": null,
    "schedulingStopping": null,
    "scanIncomplete": null,
    "scopeIssues": {
      "count": "integer"
    },
    "absolute": null,
    "beforeDue": null,
    "dueDay": null,
    "enabledDevice": null,
    "submitted": null,
    "submissionStartedAt": {
      "at": "text"
    },
    "submissionReturnedAt": {
      "at": "text"
    },
    "submissionElapsed": {
      "nanoseconds": "text"
    },
    "submissionReturnedSuccess": null,
    "submissionReturnedFailure": {
      "hresult": "integer"
    },
    "submissionObservationMissing": null,
    "ledgerConfirmedAt": {
      "at": "text"
    },
    "unknown": null,
    "unavailable": null,
    "missed": {
      "count": "integer"
    },
    "id": null,
    "at": null,
    "beforeSeconds": null,
    "clock": null,
    "fraction": null,
    "zone": null,
    "zoneVersion": null,
    "fold": null,
    "foldNone": null,
    "foldEarlier": null,
    "foldLater": null,
    "minuteHelper": null,
    "saveFirst": null,
    "libraryEnabled": null,
    "enable": null,
    "disable": null,
    "handled": null,
    "handle": null,
    "cancelled": null,
    "upcoming": null,
    "due": null,
    "retryOriginal": null,
    "pendingResult": null,
    "settingsPending": null,
    "refresh": null,
    "help": null,
    "invalidInput": null,
    "mode": null,
    "minutes": null,
    "discardPending": null,
    "pendingDiscardHelp": null,
    "offset": null,
    "exactValue": null,
    "overview": null,
    "more": null,
    "noDeliveryRecords": null,
    "openTask": null,
    "genericBody": null,
    "deliveryRecords": null,
    "noScheduledTasks": null,
    "failedBeforeCall": null,
    "inAppOnly": null
  },
  "editor": {
    "source": null,
    "revealedSource": null,
    "search": null,
    "replace": null,
    "nativeRangeChanged": null,
    "nativeRangesOverlap": null,
    "rangeSplitsCharacterOrLineBreak": null,
    "sourceEditorRangeRetiredLabel": null,
    "styleUpdatePending": null,
    "personalRecoveryBaselineMismatch": null,
    "draftChangedOldProposal": null,
    "nativeSelectionInvalid": null,
    "currentConstructSourceLabel": null,
    "cmFind": null,
    "cmInvalidPattern": null,
    "cmReplaceInput": null,
    "cmNext": null,
    "cmPrevious": null,
    "cmAllMatches": null,
    "cmMatchCase": null,
    "cmRegexp": null,
    "cmWholeWord": null,
    "cmReplaceAction": null,
    "cmReplaceAll": null,
    "cmClose": null,
    "cmGoToLine": null,
    "cmInvalidLine": null,
    "cmGo": null,
    "cmReplacedMatchLine": null,
    "cmReplacedMatchCount": null,
    "cmCurrentMatch": null,
    "cmOnLine": null,
    "cmSelectionDeleted": null,
    "savedProposalChanged": null,
    "retiredSaveBasisRejected": null,
    "closeRecoveryFrozen": null,
    "closeBodyFrozen": null,
    "closeInsertionFrozen": null
  },
  "error": {
    "request": {
      "status": "integer"
    },
    "resourceRead": null,
    "invalidResponse": null,
    "networkRequest": null,
    "nativeLocalUnavailable": null,
    "nativeLocalOperationUnavailable": null,
    "nativeLocalResultUnknown": null,
    "nativeLocalBusy": null,
    "reopenSource": null,
    "openedSourceBasisUnqualified": null,
    "sourceObjectChangedAfterOpen": null,
    "sourceOutsideSelectedRoot": null,
    "reopenFileSession": null,
    "invalidDraftResolutionAction": null,
    "reopenFile": null,
    "reviewedMergeRequired": null,
    "saveBaseUnknown": null,
    "recoveredDraftBaseConflict": null,
    "restoreBeforeSourceEdit": null,
    "admittedNodeIdentityChanged": null,
    "sourceChangedOutsideSession": null,
    "openSourceFirst": null,
    "saveAsTargetMustBeAbsent": null,
    "privateCoreInstanceBusy": null,
    "sourceNotUtf8": null,
    "sourceByteLimit": null,
    "sourceReadbackMismatch": null,
    "nativeSourceFileRequired": null,
    "invalidNoteName": null,
    "invalidOperationIdentifier": null,
    "absolutePathRequired": null,
    "dotPathComponentsUnsupported": null,
    "pathContainsNul": null,
    "pathNamespaceUnsupported": null,
    "pathAliasUnsupported": null,
    "clientPreferencesConflict": null,
    "clientPreferencesRevisionExhausted": null,
    "clientPreferencesReadbackMismatch": null,
    "clientPreferencesByteLimit": null,
    "clientPreferencesRecordUnsupported": null,
    "deviceNamespaceUnavailable": null,
    "deviceIdentityMissingWithRecords": null,
    "deviceBindingRecordInvalid": null,
    "deviceBindingIdentityMismatch": null,
    "deviceRecordByteLimit": null,
    "deviceRecordChangedDuringRead": null,
    "deviceCasDigestRequired": null,
    "deviceStateConflict": null,
    "deviceReadbackMissing": null,
    "deviceReadbackUnknown": null,
    "deviceNamespaceMemberLimit": null,
    "deviceRecordNameNotUnicode": null,
    "deviceNamespaceMemberUnsupported": null,
    "deviceIdentityByteLimit": null,
    "deviceIdentityUuidInvalid": null,
    "deviceIdentityRecordUnsupported": null,
    "deviceRecordValidatorUnavailable": null,
    "deviceBindingPlatformUnsupported": null,
    "fileServiceUnavailable": null,
    "fileServiceIncomplete": null,
    "responseEncodingFailed": null,
    "fileSessionMissing": null,
    "filePathMissing": null,
    "dependencyRootMissing": null,
    "fileSessionUnavailable": null,
    "fileSessionExpired": null,
    "hostAddressDisallowed": null,
    "localSessionInvalid": null,
    "launchRootUnavailable": null,
    "launchPathUnavailable": null,
    "creationOperationIdRequired": null,
    "previewSourceByteLimit": null,
    "compileServiceUnavailable": null,
    "previewBusy": null,
    "compileSessionUnavailable": null,
    "frozenCompileInputLimit": null,
    "notesFrozenInputLimit": null,
    "notesDependencyReceiptInvalid": null,
    "compilerInputUnavailable": null,
    "compilerOutputUnavailable": null,
    "compilerDiagnosticUnavailable": null,
    "previewTimeout": null,
    "compilerProcessFailed": null,
    "compilerOutputInvalid": null,
    "editPreviewStale": null,
    "bodyInsertionUnavailable": null,
    "sourceEditRequired": null,
    "generatedContentReadOnly": null,
    "editOriginMissing": null,
    "editOriginBytesChanged": null,
    "inlineEditOnly": null,
    "headingLevelRange": null,
    "bodyInsertionKindUnsupported": null,
    "editCharacterBoundaryInvalid": null,
    "linkKindUnsupported": null,
    "fileLinkInvalid": null,
    "linkSourcePathInvalid": null,
    "filePathInvalid": null,
    "linkTargetMissing": null,
    "linkDependencyRootUnavailable": null,
    "linkOutsideProjectRoot": null,
    "ordinarySourceFileRequired": null,
    "filePathUnsupported": null,
    "localDrivePathRequired": null,
    "compileIsolationCreateFailed": null,
    "compileProcessHandleUnavailable": null,
    "compileIsolationUnsupported": null,
    "previewDisplayTreeBudget": null
  },
  "cli": {
    "description": null,
    "requestRetained": {
      "path": "text",
      "operationId": "text"
    },
    "complete": null,
    "partial": null,
    "unknown": {
      "operationId": "text",
      "path": "text"
    },
    "error": {
      "code": "text"
    },
    "deliveryFailed": {
      "operationId": "text",
      "path": "text"
    },
    "requestFileRequired": null,
    "invalidInput": null,
    "invalidEndpoint": null,
    "credentialsRequired": null,
    "requestConflict": null,
    "unsupported": null,
    "outputExists": {
      "path": "text"
    },
    "helpCommands": null,
    "usageHeading": null,
    "commandsHeading": null,
    "optionsHeading": null,
    "argumentsHeading": null,
    "invalidArguments": null,
    "helpFlag": null,
    "versionFlag": null
  },
  "everyday": {
    "searchWithin": {
      "p0": "text"
    },
    "searchKeyboardHint": null,
    "noMatches": null,
    "resultsTitle": {
      "title": "text"
    }
  },
  "graph": {
    "title": null,
    "refreshAuthorizedSnapshot": null,
    "scope": null,
    "localScope": null,
    "libraryScope": null,
    "direction": null,
    "bothDirections": null,
    "outgoing": null,
    "incoming": null,
    "neighborhoodDepth": null,
    "relationshipType": null,
    "allRelationships": null,
    "directoryGroup": null,
    "allDirectories": null,
    "layout": null,
    "generalLayout": null,
    "hierarchicalLayout": null,
    "familyLayout": null,
    "clearFilters": null,
    "tagCondition": null,
    "tagMatchMode": null,
    "includeDescendants": null,
    "exactDirectTag": null,
    "clearTagCondition": null,
    "tagTreeUnavailable": null,
    "tagTreeUnauthorizedOrIncomplete": null,
    "libraryDirectionHint": null,
    "tagConditionUnconfirmed": null,
    "partialTagMembers": null,
    "scopeSummary": {
      "p0": "text",
      "p1": "integer",
      "p2": "integer"
    },
    "localNeighborhood": {
      "p0": "integer",
      "p1": "text"
    },
    "expansionCount": {
      "p0": "integer"
    },
    "authorizedScope": null,
    "partialSourceCoverage": null,
    "truncatedRead": null,
    "searchAria": null,
    "searchPlaceholder": null,
    "locateNode": {
      "p0": "text"
    },
    "noMatchesInScope": null,
    "cycleUsesGeneralLayout": null,
    "canvasLimit": {
      "p0": "integer",
      "p1": "integer"
    },
    "derivedReverseSuffix": null,
    "keyboardInstructions": null,
    "openNote": null,
    "expandNeighborhood": null,
    "symmetricRelationship": null,
    "sourceSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "derivedReverseSource": null,
    "originalAuthoredRelationship": null,
    "fieldSource": {
      "p0": "text",
      "p1": "text"
    },
    "nativeContent": null,
    "openAuthoringSource": null,
    "readOnlyEditingHint": null,
    "selectionInstructions": null,
    "clearSelection": null,
    "keyboardResults": null,
    "selectNode": {
      "p0": "text"
    },
    "openNode": {
      "p0": "text"
    },
    "zoomIn": null,
    "zoomOut": null,
    "fitViewport": null,
    "panLeft": null,
    "panRight": null,
    "panUp": null,
    "panDown": null,
    "nodeKeyboardInstructions": {
      "p0": "text"
    }
  },
  "tagPicker": {
    "searchAria": {
      "p0": "text"
    },
    "previousPage": null,
    "nextPage": null,
    "fullPath": null,
    "rootLevel": null,
    "directTagPlaceholder": null,
    "currentSelection": {
      "p0": "text"
    },
    "unavailableSelection": null,
    "pageSummary": {
      "p0": "integer",
      "p1": "integer",
      "p2": "integer"
    }
  },
  "tagTree": {
    "incompleteTree": null,
    "budgetExceeded": null,
    "invalidIdentityOrParent": null,
    "crossWorkspaceIdentity": null,
    "invalidParent": null,
    "cycle": null,
    "unavailableTag": null,
    "invalidMatchMode": null,
    "invalidLegacyShortcut": null,
    "invalidSavedMode": null,
    "invalidShortcutCollection": null,
    "missingShortcutMode": null
  },
  "native": {
    "runtimeUnavailable": null,
    "startupUnavailable": null,
    "closing": null,
    "closeBlocked": null,
    "hostStartFailed": null,
    "libraryTitle": null,
    "captureTitle": null,
    "reminderSettings": null
  },
  "queryView": {
    "invalidRecoveryRecord": null,
    "undatedGroup": null,
    "disclosure": null,
    "personalDisplayHelp": null,
    "retainedUnprojectedChoice": {
      "p0": "text"
    },
    "kindLabel": null,
    "table": null,
    "list": null,
    "board": null,
    "calendar": null,
    "boardColumnLabel": null,
    "calendarColumnLabel": null,
    "visibleColumnLabel": {
      "p0": "text"
    },
    "resetPersonal": null,
    "missingProjectionColumn": {
      "p0": "text"
    },
    "invalidFieldBinding": {
      "p0": "text"
    },
    "chart": null,
    "detailedDensity": null,
    "compactDensity": null,
    "densityLabel": null,
    "bodySummaries": null,
    "thumbnails": null,
    "resetLocal": null,
    "boardGroupFieldLabel": null,
    "calendarDateFieldLabel": null,
    "chartValueFieldLabel": null,
    "equivalentTable": null,
    "filenameFallbackTitle": null,
    "unpin": null,
    "pin": null,
    "filenameFallback": null,
    "emptyBody": null,
    "bodySummaryState": {
      "p0": "text"
    },
    "thumbnailLifecycleUnavailable": null,
    "thumbnailBasisUnavailable": null,
    "tableCaption": {
      "p0": "text",
      "p1": "integer"
    },
    "partialCaptionScope": null,
    "currentCaptionScope": null,
    "boardHelp": {
      "p0": "text"
    },
    "calendarHelp": {
      "p0": "text"
    },
    "undatedCount": {
      "p0": "integer"
    },
    "chartHelp": {
      "p0": "text"
    },
    "noPlottableValues": null,
    "nonNumericRows": {
      "p0": "integer"
    }
  },
  "queryValue": {
    "absent": null,
    "explicitNull": null,
    "invalid": null,
    "unavailable": null,
    "unprojected": null,
    "aggregateFallback": null,
    "generatedRowFallback": null
  },
  "queryValidation": {
    "incompleteJsonString": null,
    "jsonNestingExceeded": null,
    "duplicateJsonMember": {
      "p0": "text"
    },
    "planBudgetExceeded": null,
    "planObjectRequired": null,
    "unknownPlanMember": {
      "p0": "text"
    },
    "scopeObjectRequired": null,
    "invalidScope": null,
    "typeArrayRequired": null,
    "expressionArrayRequired": {
      "p0": "text"
    },
    "invalidWhereOrTake": null,
    "advancedObjectRequired": null,
    "unionSourcesRequired": null,
    "invalidParameterDeclaration": null,
    "parameterObjectRequired": null,
    "invalidNativeParameter": null,
    "stableOpenRequired": null,
    "nestedLiteralUnsupported": null,
    "ambiguousValueBranch": null,
    "scalarRepresentationMismatch": null,
    "navigationValueMissing": null,
    "navigationFieldInvalid": null,
    "navigationBranchAmbiguous": null,
    "nestedNavigationUnsupported": null,
    "directoryIdentityUnavailable": null,
    "libraryIdentityUnavailable": null,
    "containsTextFieldRequired": null,
    "tagsFieldUnavailable": null,
    "frozenOutputIdMissing": null,
    "generatedRowReadOnly": null,
    "rowLifecycleMissing": null,
    "trashRowIdentityMissing": null,
    "trashTargetIdentityMissing": null,
    "stableOpenUnavailable": null,
    "trashSourceBasisMissing": null,
    "unsupportedOperator": null,
    "containsTextValueRequired": null
  },
  "periodNavigation": {
    "day": null,
    "week": null,
    "month": null,
    "quarter": null,
    "year": null,
    "disclosure": null,
    "seriesPlaceholder": null,
    "seriesLabel": null,
    "keyPlaceholder": null,
    "keyLabel": null,
    "lookup": null,
    "series": null,
    "kind": null,
    "key": null,
    "previous": null,
    "next": null,
    "explicitPeriodHelp": null,
    "createDisclosure": null,
    "parentLabel": null,
    "namePlaceholder": null,
    "nameLabel": null,
    "titleLabel": null,
    "bodyLabel": null,
    "createOpen": null,
    "parent": null,
    "requiredName": null,
    "optionalTitle": null,
    "nativeBody": null,
    "uniqueSeriesHelp": null,
    "changedLookup": null,
    "schemaUnavailable": null,
    "definitionUnavailable": null,
    "exactKeyRequired": null,
    "resolving": null,
    "resolvedPeriod": {
      "p0": "text"
    },
    "resolvedBounds": {
      "p0": "text"
    },
    "lookupSummary": {
      "p0": "text",
      "p1": "integer",
      "p2": "text"
    },
    "completeFrozenScope": null,
    "partialScope": null,
    "uniqueSeries": null,
    "multipleSeries": null,
    "existingTargetUnavailable": null,
    "completeNoMatch": null,
    "partialNoMatch": null,
    "creationLocationRequired": null,
    "submittedOpenPending": {
      "p0": "text"
    },
    "createdOpened": null,
    "createdWithNewInput": null,
    "originalOperationRetained": {
      "p0": "text",
      "p1": "text"
    },
    "lookupBeforeCreating": null,
    "confirmPreviousCreation": null
  },
  "tagNavigation": {
    "disclosure": null,
    "readRegistry": null,
    "addCurrentDirectoryShortcut": null,
    "invalidRecoveryRecord": null,
    "newNameLabel": null,
    "createTag": null,
    "createAssignSaved": null,
    "confirmOriginal": null,
    "cancelOriginal": null,
    "treeScopeHelp": null,
    "savedNoteRequired": null,
    "readingRegistry": null,
    "newParentLabel": null,
    "sameNameWarning": {
      "p0": "integer"
    },
    "completeRegistryRead": null,
    "registryUnavailable": {
      "p0": "text"
    },
    "searchLabel": null,
    "treePageSummary": {
      "p0": "integer",
      "p1": "text",
      "p2": "integer",
      "p3": "integer",
      "p4": "integer"
    },
    "searchMatches": null,
    "expandedItems": null,
    "collapseDescendants": null,
    "expandDescendants": null,
    "subtreeEntry": {
      "p0": "text"
    },
    "exactEntry": null,
    "saveSubtreeShortcut": null,
    "saveExactShortcut": null,
    "rename": null,
    "renamePrompt": null,
    "changeParent": null,
    "completePath": null,
    "previousPage": null,
    "nextPage": null,
    "parentDialogTitle": null,
    "parentLabel": null,
    "previewParentChange": null,
    "directoryShortcutAdded": null,
    "directoryTargetState": {
      "p0": "text"
    },
    "missingTarget": null,
    "unavailableIdentity": null,
    "persistenceBeforeSendFailed": {
      "p0": "text"
    },
    "noPendingOperation": null,
    "preparationMismatch": null,
    "originalEnded": null,
    "committedPlanIdMissing": null,
    "originalPlanIdMissing": null,
    "cancelCommitUnconfirmed": null,
    "registrationUnconfirmed": null,
    "assignmentCommittedSessionChanged": null,
    "committedWithoutPreparation": null,
    "registrationComplete": null,
    "recoveryPersistenceFailed": {
      "p0": "text"
    },
    "originalRetained": {
      "p0": "text",
      "p1": "text"
    },
    "directoryConfirmationTitle": null,
    "renameConfirmationTitle": null,
    "createAssignConfirmationTitle": null,
    "createConfirmationTitle": null,
    "directoryConfirmationHelp": null,
    "assignmentConfirmationHelp": {
      "p0": "text"
    },
    "exactPlanDisclosure": null,
    "commitPreview": null,
    "subtreeMode": null
  },
  "queryStatus": {
    "superseded": null,
    "frozenSummary": {
      "p0": "text",
      "p1": "integer",
      "p2": "text",
      "p3": "text",
      "p4": "text"
    },
    "completeFrozen": null,
    "partialFrozen": null,
    "displayedCountSuffix": {
      "p0": "integer"
    },
    "unconfirmedCurrentnessSuffix": null,
    "completeFrozenEmptySuffix": null,
    "stale": null,
    "partialSummary": {
      "p0": "integer",
      "p1": "text"
    },
    "limitReachedSuffix": null,
    "limitedCompleteSummary": {
      "p0": "integer",
      "p1": "integer"
    },
    "completeSummary": {
      "p0": "integer"
    },
    "completeEmpty": null,
    "savedDefinitionUpdated": null,
    "pinnedDefinitionDiffers": null,
    "selectionLeftResult": null,
    "selectionCoverageUnknown": null,
    "readingScope": null,
    "failed": {
      "p0": "text"
    },
    "readRevision": {
      "p0": "text"
    },
    "perFileSnapshotHelp": null,
    "exactSnapshotHelp": {
      "p0": "text"
    },
    "frozenSnapshotFallback": null,
    "pendingAdmissionCount": {
      "p0": "integer"
    },
    "diagnosticCount": {
      "p0": "integer"
    },
    "frozenNoMatchingNotes": null,
    "currentNoMatchingNotes": null,
    "partialNoMatchingRows": null,
    "displayLimitSuffix": null,
    "externalPendingSuffix": null
  },
  "queryPanel": {
    "title": null,
    "valueNavigationTitle": null,
    "libraryTitle": null,
    "copyDefinitionToTemporary": null,
    "exactPlanHelp": null,
    "queryDisclosure": null,
    "searchTitlePlaceholder": null,
    "searchTitleLabel": null,
    "wholeLibrary": null,
    "liveNotes": null,
    "readOnlyTrash": null,
    "includeDescendants": null,
    "searchBody": null,
    "scopeLabel": null,
    "sortLabel": null,
    "savedSelectionSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "pinnedDefinition": null,
    "currentDefinition": null,
    "directoryChip": {
      "p0": "text"
    },
    "entireLibrary": null,
    "typeChip": {
      "p0": "text"
    },
    "switchToExactTag": null,
    "switchToSubtreeTag": null,
    "descendingToggle": null,
    "ascendingToggle": null,
    "displayLimitLabel": null,
    "openLibraryHelp": null,
    "ordinaryFolderHelp": null,
    "retryQuery": null,
    "outputResults": null,
    "outputFallbackLabel": null,
    "openAuthorizedResource": null,
    "cancelRun": null
  },
  "queryShortcut": {
    "invalidItem": null,
    "recoveryFailed": {
      "p0": "text"
    },
    "disclosure": null,
    "addCurrent": null,
    "namePrompt": null,
    "defaultNewName": null,
    "localStorageHelp": null,
    "backupResetInvalid": null,
    "moveUp": null,
    "remove": null,
    "recentEntry": {
      "p0": "text",
      "p1": "text"
    },
    "trashSuffix": null,
    "originalLibraryRequired": null,
    "tagModeRequired": null,
    "stableTargetMissing": null,
    "targetState": {
      "p0": "text"
    },
    "targetMissing": null,
    "tagModeMissing": null,
    "directoryUnavailable": null,
    "targetUnavailable": {
      "p0": "text"
    },
    "addRow": null,
    "openTargetUnavailable": {
      "p0": "text"
    }
  },
  "queryCapture": {
    "title": null
  },
  "queryColumn": {
    "title": null,
    "noteOrRow": null,
    "actions": null,
    "note": null
  },
  "queryFilter": {
    "disclosure": null,
    "typeLabel": null,
    "valueTypeLabel": null,
    "exactValueLabel": null,
    "exactValue": null,
    "add": null,
    "fieldLabel": null,
    "conditionLabel": null,
    "unavailableOriginalField": null,
    "unavailableOriginalBranch": null,
    "advancedDisclosure": null,
    "celLabel": null,
    "applyCel": null,
    "projectionLabel": null,
    "addTypePlaceholder": null,
    "unavailableRetainedValue": null,
    "unavailableProjection": null,
    "unavailableProjectionChoice": null,
    "tagChip": {
      "p0": "text",
      "p1": "text"
    }
  },
  "queryOperator": {
    "equals": null,
    "notEquals": null,
    "greaterThan": null,
    "atLeast": null,
    "lessThan": null,
    "atMost": null,
    "startsWith": null,
    "endsWith": null,
    "hasItem": null,
    "empty": null,
    "present": null,
    "containsText": null,
    "explicitNone": null
  },
  "queryAggregate": {
    "noteCount": null,
    "sum": null,
    "minimum": null,
    "maximum": null,
    "run": null,
    "groupLabel": null,
    "numericFieldLabel": null,
    "unavailableOriginalField": null,
    "returnToNotes": null,
    "partialInputHelp": null,
    "noFieldGrouping": null,
    "unavailableRetainedChoice": null,
    "countOutput": null,
    "knownInputOnly": null,
    "countValues": null,
    "countDistinct": null,
    "avg": null,
    "count": null,
    "minimumValue": null,
    "maximumValue": null
  },
  "queryAdvanced": {
    "disclosure": null,
    "planLabel": null,
    "parametersLabel": null,
    "planHelp": null,
    "loadCurrentPlan": null,
    "planField": null,
    "parametersField": null,
    "runPlan": null,
    "rerunParameters": null,
    "returnToVisual": null,
    "loadUnnestExample": null,
    "nativeSyntaxHelp": null
  },
  "queryArguments": {
    "title": null,
    "noDeclarations": null,
    "modeLabel": {
      "p0": "text"
    },
    "chooseValue": null,
    "enterValue": null,
    "useDefault": null,
    "defaultValue": {
      "p0": "text"
    },
    "apply": null,
    "changed": null,
    "applied": null
  },
  "queryFacets": {
    "currentScopeTitle": null,
    "currentScopeKnownTitle": null,
    "loadedResultsTitle": null
  },
  "queryDefinition": {
    "openOwnerRequired": null,
    "disclosure": null,
    "readCurrentNote": null,
    "ownerRevision": {
      "p0": "text"
    },
    "noRetainedRevision": null,
    "pinExactRevision": null,
    "readModeLabel": null,
    "pinnedRevisionLabel": null,
    "openAndQuery": null,
    "ownerChangedRetained": null,
    "updateAndSaveNote": null,
    "ownerChangedBeforeSave": null,
    "namedRevisionLabel": {
      "p0": "text"
    },
    "unavailableRetainedName": {
      "p0": "text"
    },
    "noSavedDefinitionsSuffix": null,
    "namePlaceholder": null,
    "nameLabel": null,
    "saveQueryAndNote": null,
    "saveScopeHelp": null,
    "confirmPreviousSave": null,
    "saveReceiptUnavailable": null,
    "noteAndNameRequired": null,
    "invalidName": null,
    "saved": null,
    "originalSaveRetainedSuffix": null,
    "originalDraftRetainedSuffix": null,
    "historicalRevisionRequired": null,
    "periodCommittedReceiptRequired": null,
    "periodDocumentDeliveryRequired": null
  },
  "queryEdit": {
    "inlineDisclosure": null,
    "inlineHelp": null,
    "fieldShapeChanged": null,
    "discardOldFieldInput": null,
    "resultFieldLabel": {
      "p0": "text"
    },
    "readTagCatalog": null,
    "applyField": null,
    "statusAction": {
      "p0": "text"
    },
    "doneStatus": null,
    "openStatus": null,
    "sessionReadOnly": null,
    "rowWriteTargetMissing": null,
    "documentIdentityMismatch": null,
    "fieldIdentityChanged": null,
    "fieldApplied": {
      "p0": "text"
    },
    "confirmationTitle": {
      "p0": "text"
    },
    "confirmationHelp": null,
    "applyDraft": null,
    "discardAllFieldInputs": null
  },
  "selectionReview": {
    "queue": null,
    "queueCount": {
      "label": "text",
      "count": "integer"
    },
    "all": null,
    "pending": null,
    "location": null,
    "empty": null,
    "comment": null,
    "suggest": null,
    "existingDraft": null
  },
  "projectTemplate": {
    "project": null,
    "meeting": null,
    "person": null
  },
  "sectionCapture": {
    "title": null,
    "chooseNote": null,
    "noNote": null,
    "where": null,
    "material": null,
    "bodyEnd": null,
    "apply": null,
    "done": null,
    "noSection": null,
    "changed": null
  },
  "projectRow": {
    "resume": null,
    "recentSaves": null,
    "layouts": null,
    "writingLayout": null,
    "researchLayout": null,
    "addInColumn": null,
    "noteSource": null,
    "resultDetails": null,
    "saveNote": null,
    "openNote": null,
    "draftApplied": null
  },
  "queryPlan": {
    "fileCreated": null,
    "fileModified": null,
    "resultStage": null,
    "stageWhere": null,
    "stageName": null,
    "stageExpression": null,
    "addStage": null,
    "invalidStage": null,
    "projectTasks": null,
    "projectOwnerHelp": null,
    "projectOwnerQuery": null,
    "missingPolicy": null,
    "noteTypes": null,
    "typeLabel": {
      "p0": "text"
    },
    "removeCondition": null,
    "noCondition": null,
    "filterFieldLabel": null,
    "filterOperatorLabel": null,
    "nestedFilterHelp": null,
    "filterValueLabel": null,
    "filterTitle": null,
    "addCondition": null,
    "advancedCelDisclosure": null,
    "celProposalLabel": null,
    "adoptCondition": null,
    "projectionLegend": null,
    "projectionFieldLabel": {
      "p0": "text"
    },
    "outputNameConflict": null,
    "sortSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "descending": null,
    "ascending": null,
    "nullsFirst": null,
    "nullsLast": null,
    "removeSort": {
      "p0": "integer"
    },
    "sortFieldLabel": null,
    "sortDirectionLabel": null,
    "addSort": null,
    "groupSortHelp": null,
    "nullPlacement": null,
    "metric": null,
    "groupKey": null,
    "outputName": null,
    "removeColumn": null,
    "addKey": null,
    "editFunction": null,
    "noNewKey": null,
    "expressionField": null,
    "insertField": null,
    "invalidGroup": null,
    "groupingDisclosure": null,
    "groupFieldLabel": null,
    "aggregateFunctionLabel": null,
    "aggregateFieldLabel": null,
    "adoptGrouping": null,
    "removeGrouping": null,
    "takeLabel": null
  },
  "error.data.query": {
    "compactColumn": {
      "column": "text"
    },
    "compactSort": {
      "term": "text"
    },
    "fileTimeUnavailable": null,
    "calendarBoundArguments": null,
    "numericMetricType": null,
    "hostNoteRequired": null,
    "authorizedFieldUnavailable": null,
    "invalidTagStructureWorkspace": null,
    "typedTagRefRequired": null,
    "invalidTagRefIdentity": null,
    "tagRootUnavailableInFrozenQualifiedTree": null,
    "schemaFieldConflictsWithReservedQueryProduct": null,
    "celNestingBudgetExceeded": null,
    "nonfiniteFloatLiteral": null,
    "uintAndBytesExcluded": null,
    "unknownCelSymbol": {
      "symbol": "text"
    },
    "unknownTypedRecordMember": {
      "memberName": "text"
    },
    "listItemTypesDisagree": null,
    "structValuesExcluded": null,
    "queryRecordRequiresStringKeys": null,
    "duplicateCelRecordMember": null,
    "comprehensionRequiresTypedCollection": null,
    "fieldRequiresExistingLiteralFieldId": null,
    "fieldUnavailableInExpressionScope": null,
    "cellPredicateRequiresDirectField": null,
    "typedConstructorRequiresLiteralString": null,
    "tagInSubtreeRequiresTwoTagRefs": null,
    "tagRootDependsOnRowOrLexicalLocal": null,
    "tagRootRequiresLiteralOrFrozenParameter": null,
    "logicalOperandsRequireBool": null,
    "booleanOperandRequired": null,
    "conditionalBranchesOrTypesDisagree": null,
    "implicitScalarNumericDateConversionForbidden": null,
    "arithmeticTypesDisagree": null,
    "unaryOperandRequiresNumber": null,
    "indexArityMismatch": null,
    "typedRecordIndexRequiresLiteralKey": null,
    "unknownRecordKey": null,
    "indexTypeMismatch": null,
    "inArityMismatch": null,
    "inOperandTypeMismatch": null,
    "sizeRequiresStringListOrRecord": null,
    "stringPredicateRequiresText": null,
    "recurrenceExpansionInputsRequired": null,
    "temporalProviderAbsentFromBaseline": null,
    "temporalProviderRequiresTwoInputs": null,
    "temporalProviderRequiresOneInput": null,
    "functionNotRegisteredInCelProfile": {
      "functionName": "text"
    },
    "dynamicAndStructSyntaxExcluded": null,
    "celSourceBudgetExceeded": null,
    "nonfiniteFloatResult": null,
    "resultRecordKeyRequiresText": null,
    "unsupportedCelResultType": null,
    "invalidTypedQueryConstant": null,
    "fieldUnresolved": null,
    "recordRequiresStaticStringKeys": null,
    "hostBudgetExhausted": null,
    "tagInSubtreeArityMismatch": null,
    "tagInSubtreeRequiresTypedTagRefs": null,
    "frozenTagStructureUnavailable": null,
    "invalidInputCoverageOrFreshness": null,
    "unsupportedLifecycleScope": null,
    "parameterCollidesWithReservedProductOrField": null,
    "unnestBindingCollidesWithSymbol": null,
    "unnestRequiresArray": null,
    "whereRequiresBooleanResult": null,
    "sortNullPlacementInvalid": null,
    "sortRequiresDeclaredScalarComparator": null,
    "unknownAggregate": null,
    "rowCountAggregateRejectsExpression": null,
    "aggregateExpressionRequired": null,
    "sumRequiresIntegerOrExactDecimal": null,
    "duplicateProjectionColumn": null,
    "unknownQueryType": null,
    "identityNotAuthorized": null,
    "typesNotAuthorized": null,
    "qualifiedTitleProductUnavailable": null,
    "qualifiedBodyProductUnavailable": null,
    "qualifiedHtmlProductUnavailable": null,
    "qualifiedHtmlHeadingsUnavailable": null,
    "exactDecimalExpected": null,
    "instantExpected": null,
    "unionEqualityRequiresSelectedSchemaBranch": null,
    "invalidDecimalKey": null,
    "invalidInstantKey": null,
    "aggregateInputUndecided": null,
    "exactDecimalSumTypeMismatch": null,
    "decimalSumTypeMismatch": null,
    "aggregateComparatorUnavailable": null,
    "savedDefinitionSourceIncomplete": null,
    "savedQueryBindingUnavailable": null,
    "queryCallMissing": null,
    "queryDictionaryMissing": null,
    "savedQueryRequiresDirectNativeDictionary": null,
    "savedQueryKeyComputed": null,
    "savedQueryDictionaryComputed": null,
    "savedQueryKindAndKeyRequireDirectStrings": null,
    "savedQueryComputed": null,
    "savedQueryRequiresDictionary": null,
    "unknownSavedQueryMember": null,
    "incorrectQueryRole": null,
    "savedQueryKeyRequiresUuidV4": null,
    "duplicateSavedQueryKey": null,
    "schemaBindingMissing": null,
    "unsupportedSavedQueryBaselineOrProfile": null,
    "savedScopeLibraryMustBeCurrentOwner": null,
    "invalidInteger": null,
    "savedQueryRequiresNativeStructuralValues": null,
    "definitionRevisionNotRetainedOrAmbiguous": null,
    "definitionKeyMissingAtRevision": null,
    "definitionKeyMustRemainCoreReserved": null,
    "queryLabelRequiresReservedPrefixAndNativeName": null,
    "savedQueryRequiresExactSchemaProfileBinding": null,
    "queryLabelConflictsWithDefinition": null,
    "selectedDefinitionNotCurrentInSource": null,
    "definitionWriterBindingUnavailable": null,
    "definitionKeyAlreadyExists": null,
    "definitionInsertionRequiresQualifiedRoot": null,
    "savedQueryOfficialAstReadbackFailed": null,
    "definitionEditInvalidatedRootQualification": null,
    "queryNumericValuesRequireI64": null,
    "textIndexBudget": null,
    "textIndexArguments": null,
    "relativeDatePeriod": null,
    "relativeDateZone": null,
    "conditionGroupBudget": null,
    "conditionGroupArity": null,
    "exactComparisonTypeMismatch": {
      "actual": "text",
      "expected": "text"
    },
    "exactComparisonUnavailable": null,
    "recordConstructorInvalid": null,
    "recordKeyTextRequired": null,
    "hostDiagnosticBudget": null,
    "hostExecutionUnavailable": null,
    "executionUnavailable": null,
    "providerArityMismatch": null,
    "providerUnavailable": null,
    "providerDependencyBudget": null,
    "recurrenceUnavailable": null,
    "providerResultInvalid": null,
    "providerResultNotValue": null,
    "closedExpressionUnavailable": null,
    "celSyntaxInvalid": null,
    "functionRegistrationFailed": {
      "function": "text"
    },
    "noteControlProjectionUnavailable": {
      "entity": "text"
    },
    "noteTypeClosureUnavailable": {
      "entity": "text"
    },
    "unnestInputUndecided": null,
    "rowFilterUndecided": {
      "row": "text"
    },
    "rowSortInputUndecided": {
      "row": "text"
    },
    "i64SumOverflowOrTypeMismatch": null,
    "sumSupportsIntegerOrNativeExactDecimal": null
  },
  "queryText": {
    "mode": null,
    "all": null,
    "any": null,
    "phrase": null,
    "exclude": null
  },
  "queryDates": {
    "title": null,
    "field": null,
    "period": null,
    "beforeToday": null,
    "throughToday": null,
    "next": null,
    "endpointHelp": null,
    "today": null,
    "yesterday": null,
    "current": null,
    "previous": null,
    "past": null,
    "future": null,
    "between": null,
    "unit": null,
    "week": null,
    "month": null,
    "quarter": null,
    "year": null,
    "days": null,
    "start": null,
    "end": null,
    "zone": null,
    "adopt": null
  },
  "queryRelations": {
    "title": null,
    "relation": null,
    "nextRelation": null,
    "direction": null,
    "forward": null,
    "inverse": null,
    "firstHop": null,
    "secondHop": null,
    "addHop": null,
    "updateHop": null,
    "backToSource": null,
    "useSource": null,
    "adoptFilterFirst": null
  },
  "queryConditions": {
    "all": null,
    "any": null,
    "not": null,
    "group": null,
    "wrap": null,
    "addTo": null,
    "edit": {
      "p0": "text"
    },
    "target": {
      "p0": "integer"
    }
  },
  "queryCall": {
    "ownerHelp": {
      "p0": "text"
    },
    "selectionModeLabel": null,
    "pinnedRevisionLabel": null,
    "argumentExpressionLabel": {
      "p0": "text"
    },
    "removeArgument": {
      "p0": "text"
    },
    "newArgumentNameLabel": null,
    "argumentHelp": null,
    "addArgument": null,
    "invalidArgumentName": null
  },
  "embeddedQuery": {
    "sourceBasisChanged": null,
    "patchByteBasisMismatch": null,
    "editOutsideDefinition": null,
    "patchDraftMismatch": null,
    "adjacentWriteTargetMissing": null,
    "moveAcrossContentRefused": null,
    "arrangementContentMismatch": null,
    "viewStorageUnavailable": null,
    "discoveryRangeMismatch": null,
    "regionLabel": {
      "p0": "text"
    },
    "oldDraftSuffix": null,
    "unassociatedSource": null,
    "relocatingSource": null,
    "currentNotRun": null,
    "draftPreviewHelp": null,
    "viewSourceNote": null,
    "sourceNavigationUnavailable": null,
    "running": null,
    "refreshResults": null,
    "runDraft": null,
    "completeSourceLabel": null,
    "sourcePreviewHelp": null,
    "collapseSource": null,
    "expandSource": null,
    "collapseBuilder": null,
    "openBuilder": null,
    "builderCatalogSuperseded": null,
    "editSource": null,
    "partialBuilder": null,
    "builderUnsupported": null,
    "previewUnavailable": {
      "p0": "text"
    },
    "executionEligibilityUnavailable": null,
    "occurrenceReadOnly": null,
    "readModeHelp": null,
    "moreDisclosure": null,
    "moveUp": null,
    "moveDown": null,
    "removeHere": null,
    "callOwnerHelp": {
      "p0": "text",
      "p1": "text"
    },
    "pinnedCallDefinition": {
      "p0": "text"
    },
    "currentCallDefinition": null,
    "openDefinitionOwner": null,
    "parametersDisclosure": null,
    "parametersLabel": {
      "p0": "text"
    },
    "previewParametersHelp": null,
    "sourceExpansionUnavailable": null,
    "viewPersistenceFailed": null,
    "computing": null,
    "noResultYet": null,
    "outputRequiresCurrentRun": null,
    "oldInputSuffix": null,
    "resultBasisSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text"
    },
    "aggregateKnownInputHelp": null,
    "frozenCompleteEmpty": null,
    "statedScopeCompleteEmpty": null,
    "knownScopeEmpty": null,
    "projectionChanged": null,
    "builderTitle": null,
    "typesLabel": null,
    "conditionLabel": null,
    "takeLabel": null,
    "builderApplyHelp": null,
    "applyBuilder": null,
    "discardBuilder": null,
    "removeCallHelp": null,
    "removeDefinitionHelp": null,
    "confirmRemoval": null,
    "arrangementWriteUnavailable": null,
    "arrangementBasisChanged": null,
    "arrangementEligibilityChanged": null,
    "editSourceUnavailable": null,
    "editBasisChanged": null,
    "editEligibilityChanged": null,
    "sourceProposalLabel": {
      "p0": "text"
    },
    "sourceDialogTitle": {
      "p0": "text"
    },
    "sourceDialogHelp": null,
    "confirmSourceProposal": null,
    "cancelSourceProposal": null,
    "builderSessionChanged": null,
    "recheckBuilder": null
  },
  "queryCoverage": {
    "complete": null,
    "partial": null
  },
  "hostedQuery": {
    "productBody": null,
    "productHeadings": null,
    "productSelf": null,
    "invalidCell": null,
    "environmentChanged": null,
    "catalogRefreshFailed": null,
    "title": null,
    "authorizationHelp": null,
    "catalogUnavailable": null,
    "draftPersistenceFailed": null,
    "changedWhileBusy": null,
    "changedNotRun": null,
    "originalChoiceUnavailable": {
      "p0": "text"
    },
    "providersTitle": null,
    "seriesPoliciesTitle": null,
    "seriesPolicySummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text",
      "p4": "text",
      "p5": "text"
    },
    "dependencyUnavailable": null,
    "policyUnavailableSuffix": null,
    "originalDependencyChanged": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "removeOriginalDependency": {
      "p0": "text",
      "p1": "text"
    },
    "noDependencies": {
      "p0": "text"
    },
    "scopeLegend": null,
    "partialScopeCatalog": null,
    "allAuthorizedObjects": null,
    "noteDirectoryKind": null,
    "managedDirectoryKind": null,
    "unavailableSuffix": null,
    "retainedScopeChoice": {
      "p0": "text"
    },
    "directoryScopeLabel": null,
    "lifecycleLabel": null,
    "descendantsLabel": null,
    "unappliedScopeHelp": null,
    "invalidPlanScopeHelp": null,
    "outerScopeHelp": null,
    "applyScope": null,
    "discardScope": null,
    "scopeAuthorizationHelp": null,
    "unreadableRecovery": null,
    "discardRecovery": null,
    "completeCatalog": null,
    "partialCatalog": null,
    "unknownCatalogCoverage": null,
    "partialDependencyCatalog": null,
    "definitionSourceUnavailable": {
      "p0": "text"
    },
    "providerUnavailable": {
      "p0": "text"
    },
    "seriesPolicyUnavailable": {
      "p0": "text"
    },
    "resourcesLegend": null,
    "fieldsLegend": null,
    "productsLegend": null,
    "relationsLegend": null,
    "explicitDependencyHelp": null,
    "refreshCatalog": null,
    "planLabel": null,
    "parametersLabel": null,
    "visualDisclosure": null,
    "planControlsDisclosure": null,
    "adoptControlProposal": null,
    "controlProposalSuperseded": null,
    "combinationLabel": null,
    "unionExample": null,
    "distinctExample": null,
    "parameterExample": null,
    "addCombination": null,
    "nativeExampleHelp": null,
    "running": null,
    "run": null,
    "tagsDisclosure": null,
    "readTags": null,
    "tagModeLabel": null,
    "tagPickerLabel": null,
    "addTagCondition": null,
    "tagRequired": null,
    "nestedTagConditionRefused": null,
    "tagsFieldUnavailable": null,
    "tagScopeHelp": null,
    "savedDefinitionsDisclosure": null,
    "definitionOwnerLabel": null,
    "definitionLabel": null,
    "selectDefinitionPlaceholder": null,
    "definitionModeLabel": null,
    "currentDefinitionChoice": null,
    "pinnedDefinitionChoice": null,
    "definitionRevisionLabel": null,
    "readDefinition": null,
    "createCall": null,
    "definitionRequired": null,
    "exactHistoricalDefinitionRequired": null,
    "definitionEditingHelp": null,
    "pinnedDefinitionUnavailable": null,
    "definitionReceiptMismatch": null,
    "definitionKeyMismatch": null,
    "definitionReadSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "integer",
      "p3": "text"
    },
    "exactPinnedDefinition": null,
    "definitionRevisionUnavailable": null,
    "partialDefinitionSuffix": {
      "p0": "text"
    },
    "partialDefinitionFallback": null,
    "runningInputHelp": null,
    "scopeDecisionRequired": null,
    "objectAuthorizationChanged": null,
    "objectPermissionIncomplete": {
      "p0": "text"
    },
    "frozenResultsObtained": null,
    "resultBasisSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text",
      "p4": "text"
    },
    "previousInputSuffix": null,
    "aggregateKnownInputHelp": null,
    "resultTableLabel": null,
    "navigationColumn": null,
    "resourceUnavailable": null,
    "openBody": null,
    "noBodyRead": null,
    "editField": {
      "p0": "text",
      "p1": "text"
    },
    "trashReadOnlyHelp": null,
    "completeEmpty": null,
    "partialEmpty": null,
    "outputOffice": null
  },
  "queryChoice": {
    "unavailable": {
      "label": "text"
    }
  },
  "diagnostic": {
    "os": null,
    "json": null,
    "typst": null,
    "network": null,
    "externalTool": null,
    "dependency": null
  },
  "thumbnail": {
    "absent": null,
    "building": null,
    "ready": null,
    "failed": null,
    "unsupported": null,
    "unavailable": null,
    "sourceBasisMissing": null,
    "unknownState": null,
    "waitingVisible": null,
    "resourceBasisMissing": null,
    "exactResourceVersion": {
      "p0": "text"
    },
    "decodeIncomplete": null
  },
  "dataValidation": {
    "patchRangeInvalid": null,
    "patchReadbackMismatch": null,
    "schemaExpansionFailed": {
      "p0": "text"
    },
    "typeConflict": {
      "p0": "text",
      "p1": "text"
    },
    "recordValueRequired": null,
    "shapeUnknown": null,
    "unionUnknownMembersPreserved": null,
    "scalarRequired": null,
    "exactIntegerIncomplete": null,
    "numberIncomplete": null
  },
  "field": {
    "status": null,
    "due": null,
    "start": null,
    "priority": null,
    "project": null,
    "completedAt": null,
    "names": null,
    "phones": null,
    "emails": null,
    "addresses": null,
    "websites": null,
    "accounts": null,
    "tags": null,
    "publication": null,
    "contributors": null,
    "resources": null,
    "note": null,
    "number": null,
    "value": null,
    "text": null,
    "nodeReference": null,
    "kind": null,
    "role": null,
    "agent": null,
    "creditedAs": null,
    "date": null,
    "amount": null,
    "currency": null,
    "unit": null,
    "validity": null,
    "source": null,
    "period": null,
    "range": null,
    "event": null,
    "dependency": null,
    "label": null
  },
  "type": {
    "person": null,
    "organization": null,
    "task": null,
    "work": null,
    "paper": null,
    "periodNote": null,
    "rangeNote": null
  },
  "nativeValue": {
    "hasValue": null,
    "explicitNone": null,
    "unavailableComputed": null,
    "booleanYes": null,
    "booleanNo": null
  },
  "referenceForm": {
    "loadingChoices": null,
    "chooseActual": null,
    "noChoices": null,
    "loadingHelp": null,
    "exactChoiceHelp": null,
    "partialHelp": null,
    "unavailableHelp": null,
    "filenameFallback": {
      "p0": "text"
    },
    "nodeListUnavailable": null,
    "tagRegistryUnavailable": null
  },
  "nativeEditor": {
    "nestingLimit": null,
    "fillValue": null,
    "chooseBranch": null,
    "branchLabel": {
      "p0": "text"
    },
    "ambiguousBranch": null,
    "shapeMismatch": null,
    "addMember": null,
    "removeMember": null,
    "setNone": null,
    "unboundReadOnly": {
      "p0": "text"
    },
    "arrayRequired": null,
    "emptyArray": null,
    "itemLegend": {
      "p0": "integer"
    },
    "itemLabel": {
      "p0": "text",
      "p1": "integer"
    },
    "addItem": null,
    "cancelledStatus": null,
    "unregisteredEnumChoice": {
      "p0": "text"
    },
    "nodeAddressPlaceholder": null,
    "phonePlaceholder": null,
    "exactDecimalPlaceholder": null,
    "tagPickerLabel": {
      "p0": "text"
    },
    "tagTreeUnavailable": null,
    "nodePickerLabel": {
      "p0": "text"
    },
    "instantHelp": null,
    "civilTimeHelp": null
  },
  "dataPanel": {
    "regionLabel": null,
    "openNoteHelp": null,
    "title": null,
    "retryRead": null,
    "qualification": {
      "p0": "text"
    },
    "filterPlaceholder": null,
    "filterLabel": null,
    "unknownFieldsDisclosure": {
      "p0": "integer"
    },
    "diagnosticCount": {
      "p0": "integer"
    },
    "draftApplyHelp": null,
    "typesDisclosure": {
      "p0": "text"
    },
    "ordinaryNote": null,
    "unregisteredTypes": {
      "p0": "text"
    },
    "applyTypes": null,
    "readOnlyHelp": null,
    "moreFields": null,
    "unpinField": null,
    "pinField": null,
    "fieldWriteUnavailable": null,
    "fillField": null,
    "fieldChanged": null,
    "fieldBindingChanged": null,
    "discardFormChanges": null,
    "setExplicitNone": null,
    "noFilterMatch": null,
    "noDeclaredFields": null,
    "pinnedFields": null,
    "compositionPending": null,
    "editUnavailable": null,
    "sourceBasisChanged": null,
    "applied": null,
    "discardAllFormChanges": null
  },
  "schemaSettings": {
    "disclosure": null,
    "installScopeHelp": {
      "p0": "text"
    },
    "builtinDefault": null,
    "installed": null,
    "sourceLabel": null,
    "prepare": null,
    "contextChanged": null,
    "install": null,
    "installContextChanged": null,
    "installedNotice": null,
    "noExecutablePlan": null
  },
  "quickCapture": {
    "title": null,
    "openLibraryNoteForTemplate": null,
    "templateWizardHelp": null,
    "openTemplateWizard": null,
    "optionalPlaceholder": null,
    "requiredName": null,
    "fillField": null,
    "bodyHeading": null,
    "clearAfterOpenHelp": null,
    "createOpen": null,
    "creationUnconfirmed": {
      "p0": "text"
    },
    "submittedOpenPending": {
      "p0": "text"
    },
    "createdOpened": null,
    "createdWithNewInput": null,
    "originalCreateRetainedSuffix": null,
    "originalInputRetainedSuffix": null
  },
  "definitionProposal": {
    "reservedStatus": null,
    "admittedStatus": null,
    "cancelledStatus": null,
    "recoveryPendingStatus": null,
    "notRegisteredStatus": null,
    "title": null,
    "cacheUnavailable": null,
    "persistBeforeSendFailed": null,
    "persistenceUnknown": null,
    "ownerMismatch": null,
    "labelInputLabel": null,
    "unreadableCache": null,
    "promotePlan": null,
    "ownerHelp": {
      "p0": "text"
    },
    "writableBodyRequired": null,
    "originalCheckRequired": null,
    "nextSaveCount": {
      "p0": "integer"
    },
    "pickerLabel": null,
    "selectPlaceholder": null,
    "inspectOriginal": null,
    "retryOriginal": null,
    "invalidateOriginal": null,
    "originalIdentityHelp": null,
    "originalSummary": {
      "p0": "text",
      "p1": "text"
    },
    "uncheckedStatus": null,
    "sourceUnavailable": null,
    "definitionKeySummary": {
      "p0": "text",
      "p1": "text"
    },
    "compareDisclosure": null,
    "originalBasisHeading": null,
    "originalBasisUnavailable": null,
    "proposalSourceHeading": null,
    "currentDraftHeading": null,
    "associateOriginal": null,
    "associationBasisChanged": null,
    "associatedUnsaved": null,
    "proposalAlreadyPresent": null,
    "restoreApprovalLabel": null,
    "sameSourceApproval": null,
    "replaceSourceApproval": null,
    "restorePatch": null,
    "replaceDraft": null,
    "restoreBasisChanged": null,
    "registrationBasisChanged": null,
    "restoreReservationLimit": null,
    "restoredUnsaved": null,
    "creationUnavailable": null,
    "creationBasisChanged": null,
    "sourceChangedBeforeReserve": null,
    "originalRequestMissing": null,
    "insertedUnsaved": null,
    "originalCheckedNotApplied": null
  },
  "personalInput": {
    "unknownOriginalRoute": null,
    "title": null,
    "help": null,
    "textLabel": null,
    "copyText": null,
    "textRetrieved": null,
    "originalSaveSummary": {
      "p0": "text",
      "p1": "text"
    },
    "resolveOriginalSave": null,
    "restoreDraft": null,
    "removeRetrieved": null,
    "editCopy": null,
    "copyEditorTitle": null,
    "copyEditorLabel": null,
    "finishCopy": null,
    "copyActiveFinishFirst": null,
    "copyChanged": null,
    "copyOnlyCannotRestore": null,
    "copyFinished": null
  },
  "processingSettings": {
    "documentUnsupported": null,
    "recoveryShapeInvalid": null,
    "pendingOrDraftRequired": null,
    "operationPending": null,
    "confirmOriginalRequired": null,
    "readOriginalRequired": null,
    "noPendingOperation": null,
    "noPrepareToRetry": null,
    "noOperationToSettle": null,
    "previewOriginalRequired": null,
    "receiptMismatch": null,
    "title": null,
    "sourceLabel": null,
    "languagesLabel": null,
    "originalSummary": {
      "p0": "text",
      "p1": "text"
    },
    "resultPending": null,
    "loadedHelp": null,
    "originalRequestRetainedSuffix": null,
    "previewChanges": null,
    "inspectOriginal": null,
    "retryPrepare": null,
    "settleRetainingInput": null,
    "applyPreview": null,
    "discardInput": null,
    "previewRemoveDefaults": null,
    "recoveryUnreadable": null,
    "languageIndependenceHelp": null
  },
  "hostedFields": {
    "fieldWriteUnauthorized": null,
    "title": null,
    "saveScopeHelp": null,
    "pickerLabel": null,
    "readField": null,
    "queryFieldLabel": null,
    "predicateLabel": null,
    "predicatePlaceholder": null,
    "queryTitle": null,
    "runQuery": null,
    "resultTableLabel": null,
    "groupFallback": null,
    "resultSummary": {
      "p0": "integer",
      "p1": "text"
    },
    "partialResultSuffix": null,
    "nullCell": null,
    "operationIncomplete": null,
    "tagOperationMismatch": null,
    "unreadableRecovery": null,
    "pendingOriginalRead": null,
    "readingField": null,
    "pendingOriginalRequired": null,
    "recoveredCompareRequired": null,
    "fieldReadUnsaved": null,
    "discardUnreadableRecovery": null,
    "currentCell": {
      "p0": "text"
    },
    "currentReadUnavailable": null,
    "inputRetainedUnsaved": null,
    "recoveryPersistenceFailed": null,
    "inputLabel": null,
    "setNull": null,
    "unmatchedInputHelp": null,
    "discardUnmatchedInput": null,
    "inputIncomplete": null,
    "completeInputBeforeStructure": null,
    "readOnlyHelp": null,
    "saveField": null,
    "invalidInputRetained": null,
    "rereadField": null,
    "adoptCurrentBasis": null,
    "basisConfirmed": null,
    "inspectOriginal": null,
    "createAssignTitle": null,
    "newTagNameLabel": null,
    "duplicateTagNames": {
      "p0": "integer"
    },
    "newTagParentLabel": null,
    "tagTreeUnavailable": null,
    "previewCreateAssign": null,
    "unsavedInputBeforeTagCreation": null,
    "originalTagStatus": {
      "p0": "text",
      "p1": "text"
    },
    "authorizationCheckPending": null,
    "commitOriginalCreateAssign": null,
    "inspectOriginalCreateAssign": null,
    "cancelOriginalCreateAssign": null,
    "finishTagRecord": null,
    "directAssignmentHelp": null,
    "createAssignCommitted": null,
    "createAssignPrepared": null,
    "tagFactsChecked": null,
    "originalSaved": null,
    "originalEndedUncommitted": null,
    "originalCancelled": null,
    "originalUnconfirmed": null
  },
  "hostedStructure": {
    "createKind": null,
    "moveKind": null,
    "trashKind": null,
    "restoreKind": null,
    "copyKind": null,
    "templateKind": null,
    "prepareOriginal": null,
    "coverageLabel": null,
    "plainTextMode": null,
    "typstMarkupMode": null,
    "kindLabel": null,
    "sourceLabel": null,
    "destinationLabel": null,
    "templateLabel": null,
    "trashOperationLabel": null,
    "titleLabel": null,
    "bodyLabel": null,
    "bodyModeLabel": null,
    "parametersLabel": null,
    "inputsLabel": null,
    "title": null,
    "authorizationHelp": null,
    "refreshCatalog": null,
    "restoreReceiptRequiredSuffix": null,
    "unavailableSuffix": null,
    "partialCatalog": null,
    "completeCatalog": null,
    "selectPlaceholder": null,
    "retainedSelection": {
      "p0": "text"
    },
    "retainedInput": {
      "p0": "text"
    },
    "recoveryReadOnly": null,
    "recoveryPersistenceFailed": null,
    "resultUnconfirmed": null,
    "captureTitle": null,
    "clearCapture": null,
    "captureUnavailable": null,
    "captureTypesLabel": null,
    "retainedType": {
      "p0": "text"
    },
    "requiredSuffix": null,
    "captureFieldLabel": {
      "p0": "text"
    },
    "setFieldNone": {
      "p0": "text"
    },
    "removeField": {
      "p0": "text"
    },
    "fillField": {
      "p0": "text"
    },
    "unmatchedField": {
      "p0": "text",
      "p1": "text"
    },
    "discardField": {
      "p0": "text"
    },
    "rawInputUnrepresentable": null,
    "inputIncomplete": null,
    "unmatchedRawInputHelp": null,
    "discardUnmatchedRaw": null,
    "invalidInputBeforePrepare": null,
    "requiredFieldsOrConflicts": null,
    "originalCommitted": null,
    "originalPrepared": null,
    "originalEnded": null,
    "originalPending": null,
    "unreadableRecovery": null,
    "discardRecovery": null,
    "originalTitle": null,
    "operationStatus": {
      "p0": "text"
    },
    "lossFallbackTitle": null,
    "acceptLossesLabel": null,
    "inputIntentChanged": null,
    "inspectOriginal": null,
    "retryOriginalPrepare": null,
    "commitOriginal": null,
    "commitEligibilityChanged": null,
    "acceptLossesRequired": null,
    "protectBasisChanged": null,
    "settleOriginal": null,
    "openAuthorizedResult": null,
    "committedOpenUnavailable": null,
    "clearEndedReceipt": null
  },
  "recognition": {
    "purposeKeepOriginal": null,
    "purposeExtractText": null,
    "purposeEditableNote": null,
    "statusQueued": null,
    "statusProcessing": null,
    "statusSelectedScopeComplete": null,
    "statusPartialAcceptanceRequired": null,
    "statusBlank": null,
    "statusFailed": null,
    "statusCancelled": null,
    "statusInterrupted": null,
    "statusPrepared": null,
    "statusOriginalCommitted": null,
    "statusOriginalNotRegistered": null,
    "statusOriginalRecovering": null,
    "statusOriginalEnded": null,
    "fieldInvoiceNumber": null,
    "fieldDate": null,
    "fieldBuyerName": null,
    "fieldBuyerTaxId": null,
    "fieldSellerName": null,
    "fieldSellerTaxId": null,
    "fieldAmount": null,
    "fieldTax": null,
    "fieldTotalIncludingTax": null,
    "fieldCurrency": null,
    "fieldIssuingAuthority": null,
    "fieldDocumentNumber": null,
    "fieldPrimaryAddressees": null,
    "schemeApplicable": null,
    "schemeApplicabilityUnknown": null,
    "schemeNotApplicable": null,
    "schemeUnsupportedLayout": null,
    "wordUnconvertedStructures": null,
    "wordActiveContentNotRun": null,
    "wordStylesUncertain": null,
    "wordNumberingUncertain": null,
    "fieldCandidateUnconfirmed": null,
    "fieldMissing": null,
    "fieldDuplicateCandidates": null,
    "fieldAmbiguous": null,
    "fieldParseFailed": null,
    "issueInterruptedCheckpoints": null,
    "issuePageUnprocessed": null,
    "issueLowConfidence": null,
    "issueNoTextInNonblankRegion": null,
    "issueUnmappedPdfCharacters": null,
    "issueCrossBoundaryText": null,
    "issueImageBudget": null,
    "issueNestedImageGeometry": null,
    "issueInvoiceTotalsAmbiguous": null,
    "issueMultipleInvoiceNumbers": null,
    "issueCurrencyMissing": null,
    "issueInvoiceTotalMismatch": null,
    "issueFieldsAndStructureNeedReview": null,
    "issuePartialSourceScope": null,
    "processingPurposeAria": null,
    "formatPng": null,
    "formatJpeg": null,
    "formatOfficialDocx": null,
    "formatAria": null,
    "originalAria": null,
    "modelSetAria": null,
    "noSpecializedScheme": null,
    "schemeAria": null,
    "notDeclared": null,
    "languageChinese": null,
    "languageEnglish": null,
    "sourceLanguage": null,
    "scriptSimplified": null,
    "scriptTraditional": null,
    "scriptLatin": null,
    "sourceScript": null,
    "regionUnknown": null,
    "regionMainlandChina": null,
    "regionTaiwanChina": null,
    "regionHongKongChina": null,
    "regionUnitedStates": null,
    "sourceRegion": null,
    "pagesAria": null,
    "rectangleAria": null,
    "methodAutoFull": null,
    "methodTextLayerOnly": null,
    "methodExplicitOcr": null,
    "pageRegionMethodAria": null,
    "rotationNone": null,
    "rotationClockwiseNinety": null,
    "rotationClockwiseTwoSeventy": null,
    "rotationAria": null,
    "layoutAutomatic": null,
    "layoutSparseText": null,
    "layoutTextBlock": null,
    "layoutSingleLine": null,
    "layoutAria": null,
    "dpiAria": null,
    "newNoteParent": null,
    "newNoteName": null,
    "chooseAuthorizedEmptySlot": null,
    "fixedImportSlotAria": null,
    "startJob": null,
    "inspectOriginalOnly": null,
    "inspectJob": null,
    "cancelJob": null,
    "prepareReviewedImport": null,
    "downloadExtractedText": null,
    "downloadProvenanceAndLosses": null,
    "title": null,
    "purposeLabel": null,
    "formatLabel": null,
    "chooseOriginalLabel": null,
    "modelsLabel": null,
    "pagesLabel": null,
    "rectangleLabel": null,
    "methodLabel": null,
    "rotationLabel": null,
    "layoutLabel": null,
    "schemeLabel": null,
    "hostedEmptySlotLabel": null,
    "regionDetailsTitle": null,
    "regionDetailsHelp": null,
    "addRegion": null,
    "reviewOriginalHelp": null,
    "downloadVersusReviewHelp": null,
    "closeRetainingReview": null,
    "originalIdNotDurable": null,
    "originalIdStorageRejected": null,
    "recoveryIdRemovalRejected": null,
    "authorizedContextRequired": null,
    "capabilitiesUnconfirmed": null,
    "noInstalledModels": null,
    "slotCannotCreateSuffix": null,
    "authorizedFixedEmptySlotRequired": null,
    "authorizedLocalNoteRequired": null,
    "regionLegend": {
      "p0": "integer"
    },
    "regionNamePlaceholder": null,
    "regionNameAria": {
      "p0": "integer"
    },
    "regionPagePlaceholder": null,
    "regionPageAria": {
      "p0": "integer"
    },
    "regionCoordinatesPlaceholder": null,
    "regionCoordinatesAria": {
      "p0": "integer"
    },
    "methodAutoShort": null,
    "regionMethodAria": {
      "p0": "integer"
    },
    "regionRotationLabel": null,
    "regionRotationAria": {
      "p0": "integer"
    },
    "regionLayoutLabel": null,
    "automatic": null,
    "regionLayoutBlock": null,
    "regionLayoutLine": null,
    "regionLayoutAria": {
      "p0": "integer"
    },
    "regionScaleLabel": null,
    "regionScaleOriginal": null,
    "regionScaleThreeQuarters": null,
    "regionScaleHalf": null,
    "regionScaleAria": {
      "p0": "integer"
    },
    "removeRegion": {
      "p0": "integer"
    },
    "explicitPageRectangleRequired": {
      "p0": "integer"
    },
    "regionPageLimit": null,
    "regionNameInvalid": null,
    "regionRectangleRequired": {
      "p0": "text"
    },
    "overlappingRegions": {
      "p0": "integer"
    },
    "regionPageNotSelected": null,
    "inputsChangedNewJobRequired": null,
    "originalFileInvalid": null,
    "originalReadSummary": {
      "p0": "text",
      "p1": "integer",
      "p2": "text"
    },
    "dpiInvalid": null,
    "regionRequiredForProcessingOptions": null,
    "docxSchemeRequired": null,
    "modelsUnavailable": null,
    "originalReadRequired": null,
    "inspectingOriginal": null,
    "backgroundRequested": null,
    "originalDigestMismatch": null,
    "jobSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text"
    },
    "confirmationExpiredSuffix": null,
    "interruptedCheckpointTitle": null,
    "interruptedCheckpointHelp": null,
    "checkpointPageSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "frozenSelectionFallback": null,
    "none": null,
    "unprocessedPages": {
      "p0": "text"
    },
    "noAdditionalMissingPages": null,
    "pageStatus": {
      "p0": "integer",
      "p1": "text"
    },
    "pageUnprocessedInterrupted": null,
    "originalRegionStatus": {
      "p0": "text",
      "p1": "text"
    },
    "checkpointTextAria": {
      "p0": "text"
    },
    "readOnlyJobNoPreview": null,
    "loadingOriginalPage": {
      "p0": "integer"
    },
    "originalPreviewIdentityUnconfirmed": null,
    "originalPreviewDimensionsMismatch": null,
    "originalPageAlt": {
      "p0": "integer"
    },
    "canvasUnavailable": null,
    "originalRegionMappingUnproven": null,
    "originalPageTitle": {
      "p0": "integer"
    },
    "originalDigestAndAnnotations": {
      "p0": "text"
    },
    "noteProposalTitle": null,
    "evidenceScopeSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "docxStructuralBlocks": null,
    "undoReview": null,
    "redoReview": null,
    "compareOriginalPage": null,
    "pageDimensionsStatus": {
      "p0": "integer",
      "p1": "text",
      "p2": "text",
      "p3": "text",
      "p4": "text"
    },
    "applyPageReadingOrder": null,
    "regionEvidenceSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text"
    },
    "textLayer": null,
    "readingOrderBlockSummary": {
      "p0": "integer",
      "p1": "text",
      "p2": "text"
    },
    "pageLabel": {
      "p0": "integer"
    },
    "wordBlockLabel": {
      "p0": "integer"
    },
    "viewOriginalText": null,
    "reviewTextAria": {
      "p0": "text"
    },
    "editableReviewTextHelp": null,
    "retainTextBlock": {
      "p0": "text"
    },
    "moveBlockUp": null,
    "moveBlockDown": null,
    "moveTextBlockAria": {
      "p0": "text",
      "p1": "text"
    },
    "locateOriginalRegion": {
      "p0": "text"
    },
    "headerFooterCandidateHelp": null,
    "tableCandidateSummary": {
      "p0": "integer",
      "p1": "text"
    },
    "tableCandidateLimitations": null,
    "tableCellAria": {
      "p0": "integer",
      "p1": "integer",
      "p2": "integer"
    },
    "acceptTable": {
      "p0": "integer"
    },
    "schemeFieldReviewHelp": {
      "p0": "text",
      "p1": "text"
    },
    "noCompatibleTargetField": null,
    "chooseOriginalCandidate": null,
    "fieldCandidateAria": {
      "p0": "text"
    },
    "fieldReviewValueAria": {
      "p0": "text"
    },
    "unmappedReviewOnly": null,
    "targetFieldChoice": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "fieldMappingAria": {
      "p0": "text"
    },
    "manualFieldCorrection": {
      "p0": "text"
    },
    "originalCandidatesLabel": null,
    "reviewedValueLabel": null,
    "formalFieldMappingLabel": null,
    "candidateSourceSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "numberingKeep": null,
    "numberingRemoveConfirmed": null,
    "numberingRenumberConfirmed": null,
    "numberingAria": null,
    "numberingLabel": null,
    "confirmOfficialStructure": {
      "p0": "text",
      "p1": "text"
    },
    "issueOriginalBlockSuffix": {
      "p0": "text"
    },
    "issueContentKindsSuffix": {
      "p0": "text"
    },
    "wordGeometryUnverified": null,
    "acceptPartialScope": null,
    "confirmOriginalAndLosses": null,
    "confirmField": {
      "p0": "text"
    },
    "jobNotFinished": null,
    "reviewRequired": null,
    "tableTextSelectedAgain": null,
    "recoveryUnreadable": null,
    "originalImportTitle": null,
    "unknownInspectOriginalFirst": null,
    "notInspectedYet": null,
    "frozenSlotTarget": {
      "p0": "text"
    },
    "frozenLocalTarget": {
      "p0": "text",
      "p1": "text"
    },
    "currentLibrary": null,
    "newResource": null,
    "frozenConfirmedFieldsTitle": null,
    "fieldColumn": null,
    "formalFieldTarget": {
      "p0": "text",
      "p1": "text"
    },
    "unmappedContentOnly": null,
    "manualCorrectionRecordedSuffix": null,
    "originalCandidateMatchedSuffix": null,
    "viewFrozenScope": null,
    "viewFrozenNativeSource": null,
    "inspectOriginalImport": null,
    "acceptFrozenPlanLosses": null,
    "commitSameImportPlan": null,
    "importCommittedHelp": null,
    "openAuthorizedNewNote": null,
    "finishAndStartAnother": null,
    "cancelUncommittedPlan": null,
    "textDeliveryUnavailable": null,
    "downloadJobMismatch": null,
    "provenanceUnverifiable": null,
    "extractedTextFormatUnconfirmed": null,
    "deliveryDigestMismatch": null,
    "provenanceOriginalMismatch": null,
    "runtimeSummary": {
      "p0": "text",
      "p1": "text"
    },
    "executorHosted": null,
    "executorLocal": null,
    "dependenciesAvailable": null,
    "dependenciesUnavailable": null,
    "checkingDependencies": null,
    "selectedOriginalSummary": {
      "p0": "text",
      "p1": "integer",
      "p2": "text",
      "p3": "text"
    },
    "selectedRegionSuffix": {
      "p0": "text"
    },
    "wholePagesSuffix": null,
    "pageMemoryScopeHelp": null,
    "keepOriginalSkipRecognition": null,
    "recognizeWithNewJob": null
  },
  "office": {
    "fileBudgetExceeded": {
      "p0": "text"
    },
    "fileReadFailed": null,
    "fileBytesIncomplete": null,
    "lossCount": {
      "p0": "integer"
    },
    "noReportedLosses": null,
    "viewServerConversionDetails": null,
    "viewExactOutputPreview": null,
    "previewTitle": null,
    "previewBody": null,
    "previewNativeSource": null,
    "previewDescription": null,
    "previewOriginal": null,
    "previewProposed": null,
    "frozenQuerySummary": {
      "p0": "integer",
      "p1": "text"
    },
    "queryIncompleteSuffix": null,
    "frozenQueryPreviewAria": null,
    "cellAbsent": null,
    "cellNone": null,
    "cellInvalid": null,
    "cellUnavailable": null,
    "serverCapabilitiesMissing": null,
    "checkingAudienceAndCatalog": null,
    "catalogIncomplete": null,
    "requestRecovered": null,
    "panelTitle": null,
    "panelHelp": null,
    "recoveryNotWritable": null,
    "recoveryQuotaFailure": null,
    "recoveryWritePaused": null,
    "operationIncomplete": null,
    "authorizationChanged": null,
    "serverCapabilitiesIncomplete": null,
    "serverSoftwareRechecked": null,
    "serverExecutionHelp": null,
    "importBackendLabel": null,
    "outputBackendLabel": null,
    "chooseServerBackend": null,
    "noServerBackend": null,
    "selectedBackendUnavailable": null,
    "backendCallable": {
      "p0": "text"
    },
    "backendRoundtripUnverifiedSuffix": null,
    "legacyImportIntermediateHelp": null,
    "legacyOutputIntermediateHelp": null,
    "recheckServerSoftware": null,
    "conversionCancellationRequested": null,
    "cancellationUnconfirmed": null,
    "outputStillGenerating": null,
    "outputUnconfirmed": null,
    "outputCancelled": null,
    "outputPrepared": null,
    "outputConfirmed": null,
    "outputFailed": null,
    "outputInvalidated": null,
    "outputNotRegistered": null,
    "outputBackendUnavailable": null,
    "openAuthorizedBodyRequired": null,
    "savedBodyRequiredForReview": null,
    "draftSessionUnavailable": null,
    "bodyChangedDuringRegistration": null,
    "embeddedQueryResultMissing": null,
    "inputChangedDuringFreeze": null,
    "templateQueryRequired": null,
    "templateFieldTargetUnavailable": null,
    "fieldOnlyTemplateHasNoBody": null,
    "templateFrozenQueryRequired": null,
    "fieldQueryOrBindingRequired": null,
    "fieldTargetUnavailable": null,
    "authorizedWorkRequired": null,
    "bibliographyTargetUnavailable": null,
    "wholeLibraryAuthorizationRequired": null,
    "acceptOutputLossesRequired": null,
    "downloadDigestMismatch": null,
    "downloadComplete": null,
    "wordImportCommitted": null,
    "wordImportPrepared": null,
    "wordImportEnded": null,
    "wordImportUnconfirmed": null,
    "emptyWordTargetRequired": null,
    "importBackendUnavailable": null,
    "docxImportUnauthorized": null,
    "captionAnalysisIncomplete": null,
    "captionsInspected": null,
    "captionFallbackHelp": {
      "p0": "text"
    },
    "captionInspectionIncomplete": null,
    "acceptImportLossesRequired": null,
    "recoveryUnreadable": null,
    "discardUnreadableRecovery": null,
    "outputSectionTitle": null,
    "formatDocx": null,
    "formatDoc": null,
    "formatWps": null,
    "formatXlsx": null,
    "formatPdfDraft": null,
    "formatBibtex": null,
    "formatCslJson": null,
    "formatRis": null,
    "formatSavedWholeLibrary": null,
    "originalWholeLibrarySelectionUnavailable": null,
    "outputFormatAria": null,
    "originalSelectionOutsideCatalog": null,
    "wordOutputTargetAria": null,
    "wordReviewModeAria": null,
    "reviewBodyOnly": null,
    "reviewWithComments": null,
    "reviewWithPendingRevisions": null,
    "includeResolvedComments": null,
    "reviewSavedBodyHelp": null,
    "templateFrozenQueryAria": null,
    "chooseDisplayedAuthorizedQuery": null,
    "authorizedFieldQuery": null,
    "queryIncompleteDotSuffix": null,
    "chooseDisplayedFieldQuery": null,
    "originalResult": null,
    "queryRowCount": {
      "p0": "integer"
    },
    "originalQueryResultOption": null,
    "excelFrozenQueryAria": null,
    "wholeLibrarySavedScopeHelp": null,
    "wholeLibraryExportUnauthorized": null,
    "bibliographyScopeAria": null,
    "bibliographyCitedWorks": null,
    "bibliographyChooseAuthorizedWorks": null,
    "originalWorkUnavailable": {
      "p0": "text"
    },
    "removeOriginalWork": {
      "p0": "text"
    },
    "bibliographyPublicationOnlyHelp": null,
    "originalTargetUnavailable": null,
    "bodyTargetAria": null,
    "bibliographyBodyBasisAria": null,
    "bodyBasisCurrentDraft": null,
    "bodyBasisSaved": null,
    "includeFrozenEmbeddedQueries": null,
    "embeddedQueryFreezeHelp": null,
    "stylePolicyAria": null,
    "styleTemplate": null,
    "styleSource": null,
    "templateUploadAria": null,
    "templateInspected": null,
    "templateName": {
      "p0": "text"
    },
    "removeTemplate": null,
    "templateKeepOriginal": null,
    "templateFixedText": null,
    "templateFrozenQuery": null,
    "templateAuthorizedField": null,
    "templateSlotAria": {
      "p0": "text"
    },
    "templateSlotUnsupported": null,
    "templateTextAria": {
      "p0": "text"
    },
    "templateFieldAria": {
      "p0": "text"
    },
    "templateFieldHelp": null,
    "fieldOutputTargetAria": null,
    "prepareOutput": null,
    "originalOutputTitle": null,
    "cachedOutputHelp": null,
    "outputFileSummary": {
      "p0": "text",
      "p1": "text"
    },
    "acceptOutputLosses": null,
    "confirmOutput": null,
    "inspectOriginalOutput": null,
    "downloadConfirmedOutput": null,
    "outputDownloadUnauthorized": null,
    "cancelExternalOutput": null,
    "prepareNewOutput": null,
    "wordImportTitle": null,
    "wordImportFormatAria": null,
    "formatDocxImport": null,
    "existingDocumentSuffix": null,
    "originalImportTargetOutsideCatalog": null,
    "wordImportTargetAria": null,
    "wordTargetUnauthorized": null,
    "wordOriginalAria": null,
    "wordOriginalRead": null,
    "retainedOriginalName": {
      "p0": "text"
    },
    "inspectWordCaptions": null,
    "captionChoicesIncomplete": null,
    "prepareWordImport": null,
    "originalWordImportTitle": null,
    "wordOriginalName": {
      "p0": "text"
    },
    "cachedImportHelp": null,
    "acceptWordImportLosses": null,
    "commitWordImport": null,
    "inspectOriginalWordImport": null,
    "finishOriginalWordImport": null,
    "cancelExternalImport": null,
    "prepareAnotherWordImport": null,
    "captionMappingHelp": null,
    "captionCandidateCount": {
      "p0": "integer"
    },
    "captionBlockSummary": {
      "p0": "integer",
      "p1": "text"
    },
    "captionObjectAria": {
      "p0": "integer"
    },
    "chooseCaptionObject": null,
    "captionObjectChoice": {
      "p0": "integer",
      "p1": "text"
    },
    "captionKindAria": {
      "p0": "integer"
    },
    "chooseCaptionKind": null,
    "captionPositionAria": {
      "p0": "integer"
    },
    "chooseCaptionPosition": null,
    "captionAboveObject": null,
    "captionBelowObject": null,
    "captionTextAria": {
      "p0": "integer"
    },
    "confirmCaptionMapping": {
      "p0": "integer"
    }
  },
  "media": {
    "exactThumbnailAria": {
      "p0": "text"
    },
    "generatingPreview": null,
    "thumbnailDeliveryMismatch": null,
    "thumbnailImageDimensionsMismatch": null,
    "thumbnailPdfPageCountMismatch": null,
    "thumbnailPdfCoordinatesMismatch": null,
    "firstPageAlt": {
      "p0": "text"
    },
    "thumbnailUnsupported": null,
    "previewFailed": null,
    "loadingResourceList": null,
    "saveExactCopy": null,
    "registeredResourceAria": null,
    "refreshResources": null,
    "importFileAria": null,
    "importBudgetExceeded": null,
    "importResource": null,
    "resourceReadIncomplete": null,
    "readOnlyExactVersion": null,
    "chooseVersionAndTarget": null,
    "rectangleSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text",
      "p4": "text",
      "p5": "text",
      "p6": "text"
    },
    "pdfOriginalOriginUnits": null,
    "originalPixels": null,
    "intervalSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text",
      "p4": "text"
    },
    "pageLabel": {
      "p0": "text"
    },
    "viewAuthorizationChanged": null,
    "chooseNoteResource": null,
    "versionUnadmittedSuffix": null,
    "chooseResourceToRead": null,
    "noRegisteredResources": null,
    "resourceOutsideAuthorizedManifest": null,
    "exactVersionMissing": null,
    "loadingExactVersion": null,
    "deliveryManifestMismatch": null,
    "exactVersionOpened": {
      "p0": "text"
    },
    "surfaceSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text"
    },
    "pdfUnrotatedUnits": null,
    "rectangleLeft": null,
    "rectangleTop": null,
    "rectangleWidth": null,
    "rectangleHeight": null,
    "rectangleSelectionHelp": {
      "p0": "text"
    },
    "pixelPreview": null,
    "unrotatedPdfPage": null,
    "imageMetadataMismatch": null,
    "pdfPageCountMismatch": null,
    "pdfPageAria": null,
    "pdfGeometryMismatch": null,
    "unrotatedPdfAlt": {
      "p0": "text",
      "p1": "integer"
    },
    "viewerRetired": null,
    "decodeFailed": null,
    "timelineTimebaseMismatch": null,
    "videoDimensionsMismatch": null,
    "readOnlyTimelineSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text",
      "p4": "text"
    },
    "videoPixelDimensionsSuffix": {
      "p0": "text",
      "p1": "text"
    },
    "startTick": null,
    "setStartFromPlayer": null,
    "endTick": null,
    "setEndFromPlayer": null,
    "playerTickHelp": null,
    "playPause": null,
    "currentVideoTickAria": null,
    "videoPositionLabel": null,
    "exactRegionUnavailable": null
  },
  "pdfEvidence": {
    "citingNotes": null,
    "none": null,
    "partial": null,
    "pageText": null,
    "textLimit": null,
    "label": {
      "name": "text",
      "page": "integer"
    },
    "copy": null,
    "insert": null,
    "inserted": null,
    "copied": null,
    "alreadyInserted": null
  },
  "hostedMedia": {
    "resourcePickerAria": null,
    "catalogCoverageAria": null,
    "title": null,
    "authorizationHelp": null,
    "refreshCatalog": null,
    "resourceUnavailable": null,
    "catalogScopeMissing": null,
    "chooseAuthorizedResource": null,
    "trashReadOnlySuffix": null,
    "unavailableSuffix": null,
    "catalogPartial": null,
    "catalogExplicitScopeHelp": null,
    "catalogEmptyComplete": null,
    "resolvingStableReference": null,
    "stableReferenceResolved": null,
    "selectionUnavailable": null,
    "originalVersionChanged": null,
    "viewerRequestMismatch": null,
    "downloadUnauthorized": null,
    "viewContextChanged": null,
    "blobValidationFailed": null,
    "downloadComplete": null,
    "trashAnnotationDisabledSuffix": null,
    "downloadExactResource": null,
    "readAnnotationDiscussion": null
  },
  "syncPanel": {
    "recoveryRecordUnreadable": null,
    "title": null,
    "rootLabel": null,
    "pairIdentityLabel": null,
    "transportLabel": null,
    "originalOperationLabel": null,
    "receivedHistoryLabel": null,
    "working": null,
    "actionComplete": null,
    "originalRetainedSuffix": null,
    "commonBase": null,
    "historyVersion": null,
    "version": null,
    "readFile": {
      "p0": "text"
    },
    "filePreviewUnavailable": {
      "p0": "integer"
    },
    "previewBranchAdoption": null,
    "branchAdoptionHelp": null,
    "reviewVersionSemantics": null,
    "objectHistoryTitle": {
      "p0": "text"
    },
    "receivedHistoryHelp": null,
    "receivedRecordsAdmitted": null,
    "receivedRecordsPartial": null,
    "reloadHistoryFirstPage": null,
    "noReceivedHistory": null,
    "admittedStatus": null,
    "installedSuffix": null,
    "notInstalledSuffix": null,
    "viewHistoryVersion": {
      "p0": "text"
    },
    "nextHistoryPage": null,
    "replicaSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "integer",
      "p3": "integer"
    },
    "partialReplica": null,
    "completeReplica": null,
    "notEnabledHelp": null,
    "readLocalStatus": null,
    "enable": null,
    "refreshSavedVersions": null,
    "receiveDirectory": null,
    "exportObjects": null,
    "previewApply": null,
    "previewClone": null,
    "previewExternalAdoption": null,
    "reviewSelectedSemantics": null,
    "receivedSummary": {
      "p0": "integer",
      "p1": "integer"
    },
    "receiveScopeHelp": null,
    "unsettledCommitCount": {
      "p0": "integer"
    },
    "historicalDependencyHelp": null,
    "installedVersionSummary": {
      "p0": "text",
      "p1": "text"
    },
    "notInstalled": null,
    "conflictBranchesSuffix": null,
    "viewVersion": {
      "p0": "text"
    },
    "viewBase": {
      "p0": "text"
    },
    "viewAllReceivedHistory": null,
    "originalOperationTitle": {
      "p0": "text"
    },
    "targetSummary": {
      "p0": "text",
      "p1": "text"
    },
    "externalAdoptionHelp": null,
    "checkedInstalledObjects": null,
    "fileByteSummary": {
      "p0": "text",
      "p1": "integer"
    },
    "nonUtf8OriginalBytes": null,
    "externalRemovalsHelp": null,
    "revalidationOriginalHelp": null,
    "explicitRepairTitle": {
      "p0": "text",
      "p1": "text"
    },
    "originalBinaryBytes": null,
    "planChangeSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "integer"
    },
    "inspectOriginal": null,
    "retryOriginalPrepare": null,
    "confirmPreview": null,
    "finishConfirmed": null,
    "discardLocalPreview": null,
    "discardPreviewHelp": null,
    "cancelUnstartedProposal": null,
    "partialRecoveryHelp": null,
    "close": null,
    "replicaIsolationHelp": null,
    "readOriginalOperation": null
  },
  "syncValidation": {
    "pairIdentityRequired": null,
    "localRootRequired": null,
    "objectsRequired": null,
    "originalOperationPending": null,
    "reviewBasisChanged": null,
    "receivedBasisRetired": null,
    "exactReceivedBranchRequired": null,
    "branchSelectionRequired": null,
    "repairSourceUnavailable": null,
    "fileDigestMismatch": null,
    "selectionChangedDuringRead": null,
    "repairFileNotInBranch": null,
    "repairInputChanged": null,
    "revalidationObjectsRequired": null,
    "reviewOperationMismatch": null,
    "reviewSelectionMismatch": null,
    "reviewInputMismatch": null,
    "reviewVersionsIncomplete": null,
    "reviewCutInvalid": null,
    "semanticDependenciesRequired": null,
    "reviewOperationExpired": null
  },
  "history": {
    "availableSource": null,
    "missingSource": null,
    "unreadableSource": null,
    "invalidRecord": null,
    "localTitle": null,
    "close": null,
    "localScopeHelp": null,
    "refresh": null,
    "savedVersionsHeading": null,
    "comparisonBasisLegend": null,
    "currentSavedChoice": null,
    "currentDraftChoice": null,
    "compareSelected": null,
    "restoreSelected": null,
    "reading": null,
    "comparisonChoiceRequired": null,
    "draftSnapshotFixed": null,
    "knownTimeRange": {
      "p0": "text",
      "p1": "text"
    },
    "retentionSummary": {
      "p0": "integer",
      "p1": "integer",
      "p2": "text"
    },
    "retentionUnknownHelp": null,
    "externalChangesHelp": null,
    "commitOrderUnknown": null,
    "commitSequence": {
      "p0": "integer"
    },
    "currentSavedAriaSuffix": null,
    "currentSavedSuffix": null,
    "noRetainedRecords": null,
    "selectedUnavailable": null,
    "selectRecordHelp": null,
    "sourceMetadata": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "selectedSavedSourceHeading": null,
    "sourceOnlyHelp": null,
    "fixedSavedHeading": null,
    "fixedDraftHeading": {
      "p0": "integer"
    },
    "equalSources": null,
    "differentSources": null,
    "selectedHistoryHeading": null,
    "comparisonMetadata": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "unsavedSnapshotSuffix": null,
    "fixedComparisonSuffix": null,
    "protectedDraftCount": {
      "p0": "integer"
    },
    "protectedDraftHelp": null,
    "protectedDraftSummary": {
      "p0": "integer",
      "p1": "text"
    },
    "unknownDraftBaseSuffix": null,
    "protectedDraftHeading": null,
    "viewOriginalDraftBase": null,
    "originalSavedBaseHeading": null,
    "committedResultUnavailable": null,
    "originalNotRegistered": null,
    "originalRecoveryPending": null,
    "originalResultUnknown": null,
    "originalOperationSummary": {
      "p0": "text",
      "p1": "text"
    },
    "inspectOriginal": null,
    "retryOriginal": null,
    "retryReceiptDelivery": null,
    "savedReceiptDeliveryPending": null,
    "restoreDialogTitle": null,
    "restoreScopeHelp": null,
    "restoreBasisSummary": {
      "p0": "text",
      "p1": "text"
    },
    "restoreComparisonDisclosure": null,
    "restoreSourceHeading": null,
    "currentSavedSourceHeading": null,
    "protectDraftLabel": null,
    "protectDraftChoice": null,
    "dirtyDraftProtectionRequired": null,
    "cleanDraftProtectionHelp": null,
    "confirmRestore": null,
    "cancelRestoreDialog": null,
    "restoreSaved": null,
    "savedRefreshFailedPrefix": null,
    "savedDeliveryFailedPrefix": null,
    "committedResultPending": null,
    "originalResolved": null,
    "rejectedOriginalEnded": null,
    "originalReceiptPending": null,
    "admittedLocalNoteRequired": null,
    "retainedCommittedSource": null,
    "admittedExternalPreimage": null,
    "currentSourceNotSaved": null,
    "retentionLimited": null,
    "sourceOnlyPreview": null,
    "finishDelivery": null,
    "deliveryFinished": null,
    "recoveryIssuePrefix": null
  },
  "reviewChange": {
    "previous": null,
    "next": null,
    "draft": null,
    "disk": null,
    "position": {
      "index": "integer",
      "count": "integer"
    },
    "sources": null,
    "manual": null
  },
  "queryHit": {
    "invalidNeedle": null,
    "open": null,
    "empty": null,
    "limited": null,
    "changed": null
  },
  "hostedHistory": {
    "notRegisteredStatus": null,
    "notCommittedStatus": null,
    "committedStatus": null,
    "recoveryPendingStatus": null,
    "resolvedStatus": null,
    "cancelledStatus": null,
    "title": null,
    "readPermissionRequired": null,
    "identityUnavailable": null,
    "localIdAllocationRefused": null,
    "localRestoreRefused": null,
    "localStatusRefused": null,
    "localSettleRefused": null,
    "readOnlyScopeHelp": null,
    "cacheUnavailable": null,
    "persistBeforeSendFailed": null,
    "persistenceUnknown": null,
    "unreadableCache": null,
    "originalCacheHeading": null,
    "commitSequenceSuffix": {
      "p0": "integer"
    },
    "comparisonLabel": null,
    "compareSelected": null,
    "restoreSelected": null,
    "protectedDraftSummary": {
      "p0": "integer",
      "p1": "text"
    },
    "protectedDraftHeading": null,
    "originalDraftBaseHeading": null,
    "selectedSourceHeading": null,
    "selectedHistoryHeading": null,
    "fixedDraftHeading": {
      "p0": "integer"
    },
    "fixedSavedHeading": null,
    "comparisonMetadata": {
      "p0": "text",
      "p1": "text"
    },
    "comparisonMismatch": null,
    "originalPending": null,
    "restoreDialogLabel": null,
    "protectDraftLabel": null,
    "protectDraftChoice": null,
    "confirmRestore": null,
    "restoreBasisChanged": null,
    "cancelRestoreDialog": null,
    "restoreScopeHelp": null,
    "currentSavedBaseHeading": null,
    "originalOperationHeading": null,
    "clearCheckedRecords": null,
    "terminalCacheCleared": null,
    "supersededSaveSuffix": null,
    "resultUnchecked": null,
    "inspectOriginal": null,
    "retryOriginal": null,
    "settleOriginal": null,
    "applyOriginalReceipt": null,
    "finishUnavailableDelivery": null,
    "finishDeliveryUnavailable": null,
    "unavailableDeliveryFinished": null,
    "currentConfigurationSourceHeading": null,
    "committedResultUnavailable": null,
    "originalResultDisclosure": null,
    "originalSavedSourceHeading": null,
    "originalProtectedDraftHeading": null,
    "protectedDraftBaseHeading": null,
    "restoredApplied": null,
    "restoredSuperseded": null,
    "recoveryIssuePrefix": null
  },
  "hostedReview": {
    "mediaReadUnauthorized": null,
    "pickerLabel": null,
    "title": null,
    "saveScopeHelp": null,
    "readAnnotations": null,
    "operationIncomplete": null,
    "unreadableRecovery": null,
    "originalPending": null,
    "annotationsRead": null,
    "savedBodyRequired": null,
    "sourceBasisMismatch": null,
    "exactMediaRequired": null,
    "mediaBasisChanged": null,
    "sameBodyRequired": null,
    "selectionRequired": null,
    "mediaSuggestionUnsupported": null,
    "originalCommitted": null,
    "originalEndedWithoutSave": null,
    "prepared": null,
    "originalUnknown": null,
    "rereadRequired": null,
    "proofreadingTitle": null,
    "discardDamagedRecovery": null,
    "bodyLabel": null,
    "purposeLabel": null,
    "commentPurpose": null,
    "markPurpose": null,
    "suggestionPurpose": null,
    "targetLabel": null,
    "selectionTarget": null,
    "wholeNoteTarget": null,
    "mediaRegionTarget": null,
    "wholeMediaTarget": null,
    "replacementLabel": null,
    "prepareAnnotation": null,
    "createAnnotationOperation": null,
    "emptyReplacementHelp": null,
    "originalMediaSummary": {
      "p0": "text",
      "p1": "text"
    },
    "viewOriginalMedia": null,
    "rereadAnnotations": null,
    "inspectOriginalHeading": null,
    "previewChangeCount": {
      "p0": "integer"
    },
    "annotationHeading": null,
    "suggestionHeading": null,
    "beforeSourceHeading": null,
    "afterSourceHeading": null,
    "frozenMediaHelp": null,
    "commitOriginal": null,
    "inspectOriginal": null,
    "settleOriginal": null,
    "suggestionPending": null,
    "suggestionAccepted": null,
    "suggestionRejected": null,
    "discussionResolved": null,
    "discussionUnresolved": null,
    "suggestionSummary": {
      "p0": "text"
    },
    "targetSummary": {
      "p0": "text"
    },
    "exactTarget": null,
    "mappedTarget": null,
    "changedTarget": null,
    "ambiguousTarget": null,
    "orphanedTarget": null,
    "unavailableTarget": null,
    "locateTarget": null,
    "mediaTargetSummary": {
      "p0": "text",
      "p1": "text"
    },
    "viewMediaTarget": null,
    "replyLabel": {
      "p0": "text"
    },
    "prepareReply": null,
    "replyOperation": null,
    "prepareReopen": null,
    "prepareResolve": null,
    "resolveOperation": null,
    "prepareReject": null,
    "rejectOperation": null,
    "prepareAccept": null,
    "acceptOperation": null,
    "prepareReconfirm": null,
    "reconfirmOperation": null,
    "prepareReattach": null,
    "reattachOperation": null,
    "inputRetained": null,
    "recoveryPersistenceFailed": null
  },
  "shell": {
    "fileStatusPlain": null,
    "fileStatusUnmanaged": null,
    "fileStatusRegistrationPending": null,
    "fileStatusDuplicateIdentity": null,
    "fileStatusInvalidIdentity": null,
    "fileStatusUnsupported": null,
    "fileStatusMainMissing": null,
    "viewSource": null,
    "viewSourceDescription": null,
    "viewStyledSource": null,
    "viewStyledSourceDescription": null,
    "viewSyntaxOnDemand": null,
    "viewSyntaxOnDemandDescription": null,
    "viewVisualEditing": null,
    "viewVisualEditingDescription": null,
    "viewReading": null,
    "viewReadingDescription": null,
    "libraryNavigation": null,
    "openDocuments": null,
    "everydayNavigation": null,
    "identityCannotOpenExactly": null,
    "returnTargetMismatch": null,
    "quickOpen": null,
    "quickOpenShortcut": null,
    "recentVisits": null,
    "newNote": null,
    "openLibraryFirst": null,
    "openOutsideTypst": null,
    "saveCurrentNote": null,
    "openNoteFirst": null,
    "browseImportResources": null,
    "openRelationshipGraph": null,
    "openHeadingStructure": null,
    "back": null,
    "forward": null,
    "insertBlockActions": null,
    "embeddedQueryRequirements": null,
    "insertEmbeddedQuery": null,
    "embeddedQueryDescription": null,
    "queryEmptyScopePlaceholder": null,
    "queryName": null,
    "queryFilter": null,
    "querySource": null,
    "queryNewDefinition": null,
    "queryReuseSavedDefinition": null,
    "querySelectDefinitionOwner": null,
    "queryDefinitionOwnerNote": null,
    "queryReusedDefinition": null,
    "queryReuseVersionMode": null,
    "queryPinExactVersion": null,
    "queryReusedExactVersion": null,
    "queryLoadOwnerDefinitions": null,
    "querySelectActualOwnerFirst": null,
    "queryOwnerHasNoDefinition": null,
    "queryReuseDescription": null,
    "insertQuery": null,
    "querySourceChangedDuringConfirmation": null,
    "queryNameCharacters": null,
    "querySelectExactDefinitionVersion": null,
    "queryProposalOrInputChanged": null,
    "queryPatchMismatch": null,
    "queryInstallFieldsFirst": null,
    "contentImport": null,
    "importCreatedNoteUnavailable": null,
    "syncCheckingDraftRetained": null,
    "syncDiskChanged": null,
    "syncNoteUnreadable": null,
    "querySaveFileReceiptMissing": null,
    "querySavedReopen": null,
    "queryCommittedDiskChanged": null,
    "querySavedNewInputRetained": null,
    "oldEditCannotApply": null,
    "inputEnteredDraft": null,
    "targetOutsideCurrentLibrary": null,
    "committedContentReceiptMismatch": null,
    "noteRecycledDraftRetained": null,
    "createdFileOpenFromList": {
      "p0": "text"
    },
    "fileOperationCompletedNewInputRetained": null,
    "parentFolderRecycled": null,
    "folderOperationCompleted": {
      "p0": "text"
    },
    "childNoteChanged": null,
    "libraryStyleRecompiling": null,
    "olderVersionSavedReopen": null,
    "restoreReceiptNoteMismatch": null,
    "openedTargetDiskChanged": null,
    "closeDocument": {
      "p0": "text"
    },
    "openLibrary": null,
    "openLibraryDescription": null,
    "folderPath": null,
    "createLibrary": null,
    "createLibraryDescription": null,
    "newFolderPath": null,
    "openTypstFile": null,
    "openTypstFileDescription": null,
    "filePath": null,
    "openFile": null,
    "saveAs": null,
    "saveAsDescription": null,
    "libraryPathPlaceholder": null,
    "filePathPlaceholder": null,
    "currentPath": {
      "p0": "text"
    },
    "localDevice": null,
    "ordinaryFolderEditable": null,
    "ordinaryFolderCreateLibraryHint": null,
    "searchFilesPlaceholder": null,
    "searchFiles": null,
    "bodyPropertyQuery": null,
    "returnEntireLibrary": null,
    "emptyLibraryTitle": null,
    "emptyLibraryDescription": null,
    "searchResults": null,
    "filesAndNotes": null,
    "scanIncomplete": null,
    "toggleChildFiles": null,
    "browseFolderOnly": {
      "p0": "text"
    },
    "setFolderBrowseScope": {
      "p0": "text"
    },
    "toggleFolder": {
      "p0": "text"
    },
    "moreActionsForEntry": {
      "p0": "text"
    },
    "searchNoMatch": {
      "p0": "text"
    },
    "folderHasNoNotes": null,
    "libraryNoticeCount": {
      "p0": "integer"
    },
    "recoveryRecords": null,
    "openSelectedNote": null,
    "selectedItemMainFileUnavailable": null,
    "previewSelectedItem": null,
    "copySelectedFullPath": null,
    "wholeNodeFileActions": null,
    "openExactNoteBeforeFileImpact": null,
    "oneExactNodePerOperation": null,
    "browseNodeContents": null,
    "entryActions": {
      "p0": "text"
    },
    "selectedItemActions": {
      "p0": "integer"
    },
    "itemPreview": null,
    "itemPreviewDescription": null,
    "itemSummaryUnavailable": null,
    "nodeContents": null,
    "savingEllipsis": null,
    "showLibraryNavigation": null,
    "writingAndKnowledge": null,
    "importRecognition": null,
    "timeline": null,
    "localNativeTypst": null,
    "textAwaitingConfirmation": null,
    "recoveredDraftDiskConflict": null,
    "saving": null,
    "saveResultAwaitingConfirmation": null,
    "draftRecoveryWriteFailed": null,
    "draftRecovered": null,
    "unsaved": null,
    "saved": null,
    "openAnotherFile": null,
    "filesOnYourDevice": null,
    "localPreviewEdition": null,
    "characterCount": {
      "p0": "text"
    },
    "libraryNote": null,
    "ordinaryTypstFile": null,
    "textUpdating": null,
    "textSyncingToDraft": null,
    "checkingSyncResult": null,
    "previewAnnotationsAwaitComparison": null,
    "previewUpdating": null,
    "draftPreviewUpdated": null,
    "previewErrorSourceRetained": null,
    "recoveryDraftNotWritten": {
      "p0": "text"
    },
    "recoveryDraftRetained": null,
    "yourWritingSpaceEyebrow": null,
    "welcomeHeadline": null,
    "welcomeDescription": null,
    "openLibraryWelcomeHint": null,
    "createLibraryWelcomeHint": null,
    "openDotTypFile": null,
    "openDotTypFileWelcomeHint": null,
    "retryConnection": null,
    "ordinaryFolderOpened": null,
    "libraryOpened": null,
    "libraryPartialScan": null,
    "createNewLibrary": null,
    "localCapabilities": null,
    "diskChangedCompareBeforeSaving": null,
    "endnoteResourcesVerified": null,
    "originalEndnoteModuleStatus": {
      "p0": "text"
    },
    "noPendingEndnoteModule": null,
    "endnoteModuleConfirmedBodyUnsaved": null,
    "cancelledModuleReprepared": null,
    "originalModuleStatus": {
      "p0": "text"
    },
    "unappliedNoteInputRetained": null,
    "noteSwitchedNumberingNotOpened": null,
    "documentView": null,
    "documentLayout": null,
    "continuousLayout": null,
    "pagedPreview": null,
    "collapsePreview": null,
    "showPreview": null,
    "recycledReadOnly": null,
    "readOnlyCurrentDraft": null,
    "recoveredPreviousDraftView": null,
    "retrieveUnappliedNoteInput": null,
    "numberingControls": null,
    "outlineHeadingStructure": null,
    "recoveredDraftDiskDiffers": null,
    "compareAndMerge": null,
    "openSaveAsTarget": null,
    "compareDiskContent": null,
    "pagedPreviewQueryHint": null,
    "continuousDraftWithQueries": null,
    "sourceEditingArea": null,
    "draftPreview": null,
    "continuousReading": null,
    "streamingDraftPreview": null,
    "readOnlyDraft": null,
    "visualDraft": null,
    "currentConstructSyntax": null,
    "collapseSyntax": null,
    "sourceFormattingTools": null,
    "formatBold": null,
    "formatItalic": null,
    "formatStrike": null,
    "formatHeading": null,
    "formatEquation": null,
    "formatLink": null,
    "sourceKeyboardHint": null,
    "lastSuccessfulPreviewError": {
      "p0": "text"
    },
    "lastPreviewUpdating": null,
    "draftPreviewUnavailable": null,
    "viewSourceAction": null,
    "compilingDraft": null,
    "syncCheckingCurrentDraftRetained": null,
    "noteMovedCompareDisk": null,
    "previewUnavailableInputRetained": null,
    "editParagraphText": null,
    "expandSourceExcerpt": {
      "p0": "text"
    },
    "expandSourceHint": null,
    "layoutNeedsPagination": null,
    "viewNoteBodyMarkers": {
      "p0": "text"
    },
    "endnote": null,
    "footnote": null,
    "equationNumberCaption": null,
    "objectCaptionNumbering": null,
    "viewBodyMarkersNotes": null,
    "editEmptyContent": null,
    "readOnlyPartViewSource": null,
    "exactEquationSelected": null,
    "continueWritingPlaceholder": null,
    "startWritingPlaceholder": null,
    "newParagraphInput": null,
    "noSafeEditableRegion": null,
    "visualEditingBoundaryHint": null,
    "diagnosticSummary": {
      "p0": "text",
      "p1": "text"
    },
    "errorCount": {
      "p0": "integer"
    },
    "noticeCount": {
      "p0": "integer"
    },
    "sourceSizeLimitExceeded": null,
    "previewFailed": {
      "p0": "text"
    },
    "previousCreationUnconfirmedRetry": null,
    "creationUnconfirmedRetrySameOperation": null,
    "previousCreationUnconfirmedRetryOriginal": null,
    "libraryCreated": null,
    "ordinaryFolderCannotCreateNote": null,
    "saveToFolder": {
      "p0": "text"
    },
    "noteName": null,
    "untitledNotePlaceholder": null,
    "noteNameDescription": null,
    "createAndOpen": null,
    "noteCreatedOpenIncomplete": {
      "p0": "text"
    },
    "openOriginalNoteFromList": null,
    "queryNoteLocationNeedsComparison": null,
    "queryProposalBasisChanged": null,
    "queryRowExactNavigationMissing": null,
    "recycleResultIdentityMissing": null,
    "lastUnsavedDraftRecovered": null,
    "oldDirectoryScopeUnavailable": null,
    "returnTargetDiskChanged": null,
    "noteRecycledRestoreOrSaveAs": null,
    "creationTargetChanged": null,
    "saveQueryReservationInputChanged": null,
    "saveUnconfirmedDraftRetained": null,
    "commitSessionChangedAwaitOriginalResult": null,
    "savedRecoveryUpdateUnavailable": null,
    "saveAsCreatedTargetChanged": null,
    "savedBasisChangedCheckDisk": null,
    "savedLaterInputInDraft": null,
    "savedSentence": null,
    "savedQueriesNotRunnable": null,
    "committedDeliveryIncomplete": null,
    "savedRecoveryInformationFailed": {
      "p0": "text"
    },
    "saveUnknownConfirmSameOperation": null,
    "compareDraftAndDisk": null,
    "compareDraftAndDiskDescription": null,
    "draftOriginalVersion": null,
    "currentDiskContent": null,
    "anotherRetainedDraft": {
      "p0": "text"
    },
    "retainedDraft": {
      "p0": "text"
    },
    "draftOriginalVersionPath": {
      "p0": "text"
    },
    "thisDraftOriginalVersion": null,
    "draftOriginalVersionUnconfirmed": null,
    "mergedDraftEditable": null,
    "closeKeepDraft": null,
    "useDiskVersion": null,
    "applyMergedDraft": null,
    "mergeConfirmationNewInput": null,
    "diskVersionAppliedRecoveryKept": null,
    "explicitMergeApplied": null,
    "recoveryRecordsDescription": null,
    "noPendingFileOperations": null,
    "operationStatus": {
      "p0": "text"
    },
    "compareAndResolve": null,
    "viewAgain": null,
    "inspectFileRecovery": null,
    "inspectFileRecoveryDescription": null,
    "recoveryCompleteBefore": null,
    "recoveryCompletePlanned": null,
    "recoveryConfirmedIntermediate": null,
    "recoveryPartialAllFilesConfirmed": null,
    "recoveryOtherChanges": null,
    "recoveryUnreadable": null,
    "preOperationContent": null,
    "plannedContent": null,
    "currentContent": null,
    "fileMissingOrUnreadable": null,
    "binaryFileSize": {
      "p0": "text"
    },
    "downloadVersionToCompare": null,
    "proposedContent": null,
    "noReadableFileContent": null,
    "keepOriginalStateUnblock": null,
    "acceptAllPlannedContent": null,
    "continueRemainingOriginalFiles": null,
    "recoveryResolutionConfirmed": null,
    "insertLink": null,
    "insertLinkDescription": null,
    "linkTargetAddress": null,
    "linkTargetPlaceholder": null,
    "chooseFromLibrary": null,
    "linkDisplayText": null,
    "linkTextPlaceholder": null,
    "insert": null,
    "previewAnchorMissing": null,
    "openExternalLink": null,
    "openInBrowser": null,
    "resourceLinkExactIdentityMissing": null,
    "resourceOpenedPositionUnconfirmed": null,
    "localServiceUnavailable": null,
    "offlineFontsIncomplete": {
      "p0": "text"
    },
    "currentBodyActions": null,
    "originalCommittedReceiptRequired": null,
    "committedBodyChanged": null,
    "createdDocumentNotDelivered": null,
    "restoreCommittedCurrentSessionChanged": null,
    "deliverySessionChanged": null,
    "compareOriginalBuffer": null,
    "originalCurrentObjectUnreadable": null,
    "createdNodeIdentityRequired": null,
    "createdNodeAlreadyOpenPending": null,
    "saveAwaitingConfirmationEllipsis": null,
    "originalHistoryRestorePending": null,
    "saveAsDeliveryEndedState": null,
    "saveAsDeliveryPendingState": null,
    "inspectOriginalSaveAs": null,
    "endSaveAsDelivery": null,
    "originalNoteCreationPending": null,
    "libraryExactDeliveryPending": null,
    "noteOriginalDeliveryPending": null,
    "checkOriginalOperationSentence": null,
    "originalFileSessionUnavailable": null,
    "historyRestoreBeforeSave": null,
    "saveAsOriginalPhysicalDeliveryPending": null,
    "saveAsDeliverySessionChanged": null,
    "laterDeliverySessionChanged": null,
    "originalCommitReadUnavailable": null,
    "originalSaveAsFactTitle": null,
    "originalSaveAsFactHelp": null,
    "confirmedSaveAsRequiredToEnd": null,
    "saveStateChangedOriginalRetained": null,
    "saveAsDeliveryEndedNotice": null,
    "createdReturnForOriginalDelivery": {
      "name": "text"
    },
    "originalSaveAsCommit": {
      "operationId": "text"
    },
    "closePreparationFrozen": null,
    "closeAuthorInputPending": null,
    "closeNewInputAfterDraft": null,
    "closeRecoveryUnconfirmed": null,
    "closeBasisChanged": null,
    "closeRecoveryWriteFrozen": null,
    "closeDocumentSwitchFrozen": null,
    "closeLateOpenFrozen": null,
    "closeSaveFrozen": null
  },
  "hostedShell": {
    "bodyCannotSave": null,
    "queryPromotePlanHint": null,
    "personalFormInputMemoryOnly": null,
    "fieldsChangedQueryMustRerun": null,
    "queryRowNoBodyReadRight": null,
    "querySourceNoAuthorizedNavigation": null,
    "personalInputNotDurable": null,
    "suggestionCommittedReopenBody": null,
    "writingControlReadEndpointUnavailable": null,
    "hostedProposalBasisChanged": null,
    "cannotOpenHostPath": null,
    "checkDraftSaveBeforeEditing": null,
    "sessionExpiredDraftUndoRetained": null,
    "sessionExpiredRecoveryUnavailable": null,
    "refreshDocumentListFailed": null,
    "sharedSettingsReadPermissionChanged": null,
    "sharedSettingsVersionUnknown": null,
    "sharedProcessingDefaults": null,
    "tagStructureChangedQueryMustRerun": null,
    "newNoteNoIndependentRead": null,
    "recognitionUnavailable": null,
    "libraryConfigurationCommitted": null,
    "structureProtectionBodyOrUserChanged": null,
    "originalSaveRestoreUnverified": null,
    "structureSessionPaused": null,
    "bodySessionChangedDuringCheck": null,
    "draftProtectionUserOrObjectChanged": null,
    "structureCommittedDraftRetained": null,
    "structureResultNoBodyRead": null,
    "structureNewLocationEligibilityChanged": null,
    "originalStableFragmentLink": null,
    "stableFragmentLocationResult": null,
    "openNoteWithoutFragment": null,
    "targetUnavailable": null,
    "operationCheckingKeepLinkDraft": null,
    "resolvingAuthorizedLink": null,
    "stableLinkReceiptMismatch": null,
    "stableLinkTargetUnavailable": null,
    "targetSaveUnverified": null,
    "stagedTargetAuthorizedMismatch": null,
    "targetRecoveryUnparseable": null,
    "fragmentLabelMissingInDraft": null,
    "fragmentLabelAmbiguousInDraft": null,
    "fragmentLabelNotExactlyLocatable": null,
    "fragmentLabelExactRangeMissing": null,
    "fragmentFailureBodyUndoRetained": {
      "p0": "text"
    },
    "fragmentLateRangeNotAdopted": null,
    "fragmentExactlyLocatedInDraft": {
      "p0": "text"
    },
    "fragmentLocatedBodyUnsaved": null,
    "fragmentFailureCurrentBodyRetained": {
      "p0": "text"
    },
    "fragmentLocationIncomplete": null,
    "noteAuthorizedStableIdentityMissing": null,
    "stableIdentityUnavailable": null,
    "openOriginalForRestoreReceipt": null,
    "objectChangedRestoreReceiptRetained": null,
    "restoreObjectOrUserChanged": null,
    "restoreResultNoCurrentDeliveryRight": null,
    "rereadObjectOrUserChanged": null,
    "originalDeliveryStatusChanged": null,
    "selectDocument": null,
    "protectedDisplayClearStorageFailure": {
      "p0": "text"
    },
    "personalInputMemoryAfterClearSuffix": null,
    "credentialsInvalidCacheCleared": null,
    "authorizationChangedViewsCacheCleared": null,
    "authorizationChangedRefreshDocuments": null,
    "queryObjectOrScopeUnavailable": null,
    "queryEligibilityUnverified": null,
    "authorizationChangedRefreshMedia": null,
    "authorizationChangedRefreshLinks": null,
    "objectAuthorizationChangedRefreshDocuments": null,
    "scopedDefinitionRulesRequired": null,
    "requestFailed": null,
    "reauthenticateOriginalAccount": null,
    "recoveryAccountOrAuthorizationChanged": null,
    "authorizationChangedNewInputRetained": null,
    "reopenOriginalUnderNewAuthorization": null,
    "originalSaveUnknownIdRetained": null,
    "openOriginalCheckDraftAndOperation": null,
    "existingDraftInputNotOverwritten": null,
    "originalSaveCheckSameId": null,
    "recoveryCheckNewInputOrObjectChanged": null,
    "recoveryTargetOrBaselineMismatch": null,
    "personalInputRestoredAsUnsavedDraft": null,
    "authorizationUpdatedReopen": null,
    "connectedIdentity": {
      "p0": "text",
      "p1": "text"
    },
    "panelDocumentDirectory": null,
    "panelProperties": null,
    "panelAnnotations": null,
    "panelQueries": null,
    "panelOfficeImportOutput": null,
    "panelLibraryConfiguration": null,
    "panelMedia": null,
    "panelStructure": null,
    "panelKnowledgeLinks": null,
    "panelCitations": null,
    "panelTags": null,
    "panelRecoveryMaterials": null,
    "panelsNotReadyRetry": {
      "p0": "text"
    },
    "panelNotReady": {
      "p0": "text",
      "p1": "text"
    },
    "accessibleSearchCount": {
      "p0": "integer"
    },
    "searchIncompleteCount": {
      "p0": "integer"
    },
    "authorizationUpdatedReselectDocument": null,
    "verifyingTargetKeepDraftUndo": null,
    "openReceiptTargetMismatch": null,
    "targetRecoveryNotDurableNoSwitch": null,
    "originalSaveUnknownCannotSaveAgain": null,
    "bothDraftsRetainedCompareMerge": null,
    "personalDraftRecoveredBodyUnsaved": null,
    "currentDraftRead": null,
    "saveUnconfirmedCheckOriginal": null,
    "newInputStillInDraft": null,
    "requestIncompleteDraftRetained": null,
    "personalDraftBodyUnsaved": null,
    "connectionLostDraftRetained": null,
    "browserRecoveryUnavailableCopyInput": null,
    "signedOut": null,
    "authorizationUpdatedViewsCacheCleared": null,
    "mergeBasisConfirmedSaveToCommit": null,
    "draftChangedRegeneratePreview": null,
    "authorizedContentPreview": null,
    "previewAuthorizedDependenciesOnly": null,
    "downloadIncompleteNoDelivery": null,
    "savedSourceDownloaded": null,
    "authorizedStableNoteLinkCopied": null,
    "connectionLostNoAutomaticCommit": null,
    "searchAuthorizedDocuments": null,
    "searchDocumentsPlaceholder": null,
    "documents": null,
    "authorizedStableNoteLink": null,
    "stableFragmentNavigation": null,
    "hostedDocumentEditor": null,
    "hostedNoteTimeline": null,
    "personalUnuploadedInputOperations": null,
    "hostedLibraryConfigurationStyles": null,
    "hostedStructureOperations": null,
    "authorizedFieldsQueries": null,
    "hostedAdvancedQuery": null,
    "hostedKnowledgeLinksMentions": null,
    "hostedFormalCitations": null,
    "hostedContentsTagsNavigation": null,
    "hostedAnnotationsProofreading": null,
    "hostedAuthorizedMediaResources": null,
    "officeImportOutput": null,
    "hostedNativeContentLiteratureImport": null,
    "hostedFullRecoveryBackup": null,
    "remoteWriting": null,
    "logoutClearCache": null,
    "connectSpace": null,
    "credentialsDescription": null,
    "accessCredentials": null,
    "connect": null,
    "notConnected": null,
    "accessibleDocuments": null,
    "search": null,
    "allDocuments": null,
    "sharedDraftUndoHint": null,
    "preview": null,
    "downloadSavedSource": null,
    "saveHistory": null,
    "retrievePersonalUnuploadedInput": null,
    "rereadAndCheck": null,
    "latexEquation": null,
    "mermaidDiagram": null,
    "copyStableNoteLink": null,
    "compareKeepBothDrafts": null,
    "comparisonDescription": null,
    "confirmCurrentSaveBasis": null,
    "saveReceiptBasisMismatch": null,
    "captureBodyRecoveryRejected": null,
    "bodySaveOperationMissing": null,
    "formCopyOnly": null
  },
  "hostedEditor": {
    "modeSource": null,
    "modeStyledSource": null,
    "modeSyntaxOnDemand": null,
    "modeVisualWriting": null,
    "modeReading": null,
    "draftOrSessionChanged": null,
    "retainedSessionLimit": null,
    "structureSessionPaused": null,
    "aliasRebindRequiresPausedEditor": null,
    "sourceOccurrenceExactRangeMissing": null,
    "targetDraftChangedDuringLocation": null,
    "bodySessionChangedNoRegistration": null,
    "draftChangedDuringRead": null,
    "recoveryNewInputRetained": null,
    "libraryBasisChangedRecompile": null,
    "savedDefinitionRequiresWritableBody": null,
    "registrationBasisChangedCheckPlan": null,
    "queryReadEndpointUnavailable": null,
    "stableSessionMissingPersonalNumbering": null,
    "personalNumberingReadContextChanged": null,
    "bodyNotOpen": null,
    "noPendingModuleInstallation": null,
    "cancelledModuleReprepared": null,
    "sessionChangedNumberingNotOpened": null,
    "editingBasisChangedNoRegistration": null,
    "registrationBasisChangedNoSend": null,
    "queryProposalBasisChanged": null,
    "updatingDraftPreview": null,
    "previewSourceGenerationMismatch": null,
    "previewCurrentSaveExplicitly": null,
    "collapseBodyQueryPreview": null,
    "showBodyQueryPreview": null,
    "updateWritingPreview": null,
    "undo": null,
    "redo": null,
    "draftPreviewNotReady": null,
    "sourceQueryPreviewHint": null,
    "previousPreviewRangeReadOnly": null,
    "layoutNeedsPaginationHint": null,
    "openStableLink": null,
    "viewStableResourceLink": null,
    "generatedAndDependencyReadOnly": null,
    "saveInputUnsettled": null,
    "saveEditorChanged": null
  },
  "documentNotes": {
    "waitingProjection": null,
    "sourceRangeMismatch": null,
    "bodyMissingOrDuplicate": null,
    "uniqueMainSourceRequired": null,
    "captionSourceAmbiguous": null,
    "objectSourceRange": {
      "p0": "text",
      "p1": "integer",
      "p2": "integer"
    },
    "table": null,
    "equation": null,
    "image": null,
    "proposalSourceChanged": null,
    "writePermissionRequired": null,
    "finishComposition": null,
    "clipboardWriteUnavailable": null,
    "tableCategory": null,
    "figureCategory": null,
    "insertionLocationRequired": null,
    "title": null,
    "footnote": null,
    "endnote": null,
    "captionsAndNumbering": null,
    "summary": {
      "p0": "integer",
      "p1": "integer",
      "p2": "integer"
    },
    "waitingAuthorizedProjection": null,
    "projectionUnavailable": null,
    "finishInputOrWait": null,
    "applyContentBeforeMarkers": null,
    "applyBeforeSwitch": null,
    "applyBeforeNavigate": null,
    "sourceUnlocatable": null,
    "bodyLabel": null,
    "literalMode": null,
    "nativeMode": null,
    "noteContentMode": null,
    "contentMode": null,
    "content": null,
    "nativeModeHelp": null,
    "preserveNumbering": null,
    "captionWithoutNumber": null,
    "nativePatternNumbering": null,
    "captionNumberingMode": null,
    "nativeNumberingPattern": null,
    "numbering": null,
    "nativeNumberingExamples": null,
    "nativeNumberingPlaceholder": null,
    "revealMarker": {
      "p0": "integer"
    },
    "readOnly": null,
    "applyNoteContent": null,
    "removeDefinitionMarker": null,
    "removeMarker": null,
    "repeatAtOriginalLocation": null,
    "confirmRemoveAllLabel": null,
    "confirmRemoveAllHelp": {
      "p0": "integer"
    },
    "removeNoteAndReferences": null,
    "confirmRemovalScope": null,
    "captionHeading": {
      "p0": "text",
      "p1": "text"
    },
    "unnumbered": null,
    "captionOwnershipHelp": null,
    "preserveCaptionPosition": null,
    "aboveObject": null,
    "belowObject": null,
    "captionPosition": null,
    "position": null,
    "applyCaptionAndNumbering": null,
    "revealObjectSource": null,
    "equationNumbering": null,
    "equationNumberingHelp": {
      "p0": "text"
    },
    "nativeGenerated": null,
    "unnumberedOrUnverified": null,
    "applyEquationNumbering": null,
    "chooseEquationNumbering": null,
    "revealEquationSource": null,
    "equationSourceAmbiguous": null,
    "addCaptionToObject": null,
    "insertNote": {
      "p0": "text"
    },
    "selectNoteHelp": null,
    "captionObject": null,
    "owningObject": null,
    "chooseObjectHelp": null,
    "addCaptionToSelected": null,
    "uniqueObjectRequired": null,
    "caretInsertionHelp": null,
    "bodyEndInsertionHelp": null,
    "endnoteModuleHelp": null,
    "prepareEndnoteModule": null,
    "applyBeforePrepareModule": null,
    "inspectOriginalModuleInstall": null,
    "retryOriginalModuleInstall": null,
    "applyBeforeRetryModule": null,
    "restartCancelledModuleInstall": null,
    "applyBeforeRestartModule": null,
    "settleUninstalledModule": null,
    "applyBeforeSettleModule": null,
    "retainedNewInput": null,
    "retainedNewInputHelp": null,
    "sourceUnreadable": null,
    "proposalReadOnly": null,
    "applying": null,
    "undoAfterApplyHelp": {
      "p0": "text"
    },
    "captionScope": null,
    "noteScope": null,
    "addCaption": null,
    "newNote": {
      "p0": "text"
    },
    "applyBeforeNewProposal": null,
    "noCaption": null,
    "equationNumberingSummary": {
      "p0": "text"
    },
    "nativeNumbering": null,
    "noteCardSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "integer"
    },
    "emptyNote": null,
    "copyNoteText": null,
    "unlocatedNativeSource": {
      "p0": "text"
    },
    "noWritableProjection": null,
    "revealNativeSource": null,
    "cancelProposal": null
  },
  "writing": {
    "integerRequired": null,
    "basisChanged": null,
    "apply": null,
    "waitEditingMap": null,
    "roleNotLossless": {
      "p0": "text",
      "p1": "text"
    },
    "title": null,
    "subtitle": null,
    "uniqueTitleRequired": null,
    "documentTitle": null,
    "documentSubtitle": null,
    "titleHelp": null,
    "subtitleHelp": null,
    "titleText": null,
    "subtitleText": null,
    "addContent": null,
    "insertHelp": null,
    "paragraph": null,
    "heading": null,
    "bulletList": null,
    "numberedList": null,
    "termList": null,
    "image": null,
    "equation": null,
    "plainTable": null,
    "codeBlock": null,
    "newContent": null,
    "headingLevelHelp": null,
    "displayEquation": null,
    "codeLanguagePlaceholder": null,
    "codeLanguage": null,
    "imagePathHelp": null,
    "tsvInputHelp": null,
    "termInputHelp": null,
    "listInputHelp": null,
    "contentPlaceholder": null,
    "tableDimensions": {
      "p0": "integer",
      "p1": "integer"
    },
    "contentKind": null,
    "content": null,
    "add": null,
    "headingSourceChanged": null,
    "headingHelp": null,
    "runInHeading": null,
    "setHeadingLevel": null,
    "setRunIn": null,
    "operation": null,
    "level": null,
    "equationSourceChanged": null,
    "editEquation": null,
    "equationHelp": null,
    "nativeMathExpression": null,
    "mathExpression": null,
    "codeSourceChanged": null,
    "codeRangeUnavailable": null,
    "editCode": null,
    "codeHelp": null,
    "standaloneCodeBlock": null,
    "codeContent": null,
    "tableSourceChanged": null,
    "table": null,
    "tableHelp": null,
    "finishTableEditing": null,
    "addLink": null,
    "linkHelp": null,
    "linkTarget": null,
    "linkText": null,
    "insertClipboardTable": null,
    "clipboardTableHelp": null,
    "tsvFormat": null,
    "csvFormat": null,
    "htmlTableFormat": null,
    "acceptTextConversionLoss": null,
    "pendingTableInput": null,
    "clipboardTableSummary": {
      "p0": "integer",
      "p1": "integer",
      "p2": "integer",
      "p3": "text"
    },
    "readClipboardTable": null,
    "clipboardTargetChanged": null,
    "clipboardReadUnavailable": null,
    "inputFormat": null,
    "tableInput": null,
    "insertTable": null,
    "fixTableInput": null,
    "acceptFormatLossRequired": null,
    "toolbar": null,
    "bold": null,
    "italic": null,
    "strikethrough": null,
    "extractNote": null,
    "extractHelp": null,
    "extractionComplete": null,
    "extractionSourceChanged": null,
    "editHere": null,
    "literalSlash": null,
    "moveSection": null,
    "moveSectionUp": null,
    "moveSectionDown": null,
    "moveSectionHelp": null,
    "afterMove": null,
    "section": null,
    "list": null,
    "code": null,
    "link": null,
    "undo": null,
    "redo": null,
    "structureExpired": null,
    "structureActions": null,
    "headingSummary": {
      "p0": "text",
      "p1": "text"
    },
    "runIn": null,
    "separateParagraph": null,
    "indent": null,
    "outdent": null,
    "editSource": null
  },
  "reading": {
    "appearance": null,
    "fontSize": null,
    "lineWidth": null,
    "lineHeight": null
  },
  "tableGrid": {
    "editLabel": null,
    "toolsLabel": null,
    "sourceChanged": null,
    "selectionStatus": {
      "p0": "integer",
      "p1": "integer",
      "p2": "integer",
      "p3": "integer",
      "p4": "integer",
      "p5": "integer",
      "p6": "text",
      "p7": "text"
    },
    "cellEditingHelp": null,
    "gridNavigationHelp": null,
    "appendRowHelp": null,
    "structureReadOnly": {
      "p0": "text"
    },
    "topologyUnverified": null,
    "compositionPending": null,
    "mappingUnavailable": null,
    "proposalExpired": null,
    "structureChangeUnsafe": null,
    "changeAwaitingPreview": null,
    "nativeCellUseSource": null,
    "wholeCellSelectionNotice": null,
    "selectionLabel": null,
    "selectColumn": {
      "p0": "integer"
    },
    "selectRow": {
      "p0": "integer"
    },
    "cellTextLabel": {
      "p0": "integer",
      "p1": "integer"
    },
    "linkProjectionExpired": null,
    "nativeReadOnlyContent": null,
    "cellSourceUnavailable": null,
    "useExplicitCut": null,
    "selectionTextExportUnavailable": null,
    "flattenCopyTitle": null,
    "flattenCopyHelp": null,
    "copy": null,
    "copyConfirmationExpired": null,
    "htmlClipboardUnavailable": null,
    "clipboardWriteUnavailable": null,
    "cutTargetChanged": null,
    "copyComplete": {
      "p0": "text",
      "p1": "text",
      "p2": "integer",
      "p3": "integer"
    },
    "wholeTableScope": null,
    "selectedRangeScope": null,
    "pasteSelectionSizeMismatch": {
      "p0": "integer",
      "p1": "integer"
    },
    "pastePreviewDescription": {
      "p0": "integer",
      "p1": "integer",
      "p2": "integer",
      "p3": "integer",
      "p4": "text",
      "p5": "text"
    },
    "pasteRequiresExpansion": null,
    "pasteWithinTable": null,
    "pasteRange": null,
    "expandAndPaste": null,
    "paste": null,
    "pastePreviewExpired": null,
    "clipboardReadTargetChanged": null,
    "clipboardFormatUnsupported": null,
    "clipboardReadUnavailable": null,
    "insertRowAbove": null,
    "insertRowBelow": null,
    "insertColumnLeft": null,
    "insertColumnRight": null,
    "deleteSelectedRow": null,
    "deleteRequiresOneRow": null,
    "deleteSelectedColumn": null,
    "deleteRequiresOneColumn": null,
    "moveRowUp": null,
    "moveRowDown": null,
    "moveColumnLeft": null,
    "moveColumnRight": null,
    "moveAtBoundary": null,
    "mergeSelectedCells": null,
    "mergeSelectedCellsTitle": null,
    "mergeHelp": null,
    "merge": null,
    "splitCurrentCell": null,
    "splitCurrentCellTitle": null,
    "splitHelp": null,
    "split": null,
    "firstRowAsHeader": null,
    "leadingRowsAsHeader": null,
    "headerMustStartAtFirstRow": null,
    "removeHeader": null,
    "transposeWholeTable": null,
    "transposeRequiresNoHeader": null,
    "transposeHelp": null,
    "confirmTranspose": null,
    "copyRangeHtml": null,
    "copyRangeTsv": null,
    "copyRangeCsv": null,
    "copyWholeTableHtml": null,
    "copyWholeTableTsv": null,
    "copyWholeTableCsv": null,
    "cutRange": null,
    "cutRangeTsv": null,
    "editSource": null,
    "pastePreviewLabel": null
  },
  "proofreading": {
    "categoryCharacter": null,
    "categoryTypo": null,
    "categoryPair": null,
    "categorySensitive": null,
    "optionsShapeInvalid": null,
    "ruleFormatInvalid": null,
    "allowlistFormatInvalid": null,
    "sharedDictionaryOriginMissing": null,
    "allowlistBudgetExceeded": null,
    "allowlistTermInvalid": null,
    "localTitle": null,
    "preferencesSaveFailed": null,
    "selectionRequired": null,
    "scanning": null,
    "scanBasisChanged": null,
    "scanSummary": {
      "p0": "integer",
      "p1": "integer",
      "p2": "text"
    },
    "partialScopeSuffix": null,
    "annotationBasisChanged": null,
    "saveBeforeAnnotations": null,
    "annotationBatchRange": null,
    "ignoreOperation": null,
    "annotateOperation": null,
    "ignoreSaved": null,
    "annotationsSaved": null,
    "help": null,
    "languagesPlaceholder": null,
    "languagesUpdated": null,
    "languagesLabel": null,
    "languageIndependenceHelp": null,
    "loadSharedSuggestions": null,
    "sharedSuggestionsLoaded": null,
    "noSharedSuggestions": null,
    "sharedSuggestionsSummary": {
      "p0": "text",
      "p1": "text"
    },
    "adoptSharedSuggestions": null,
    "sharedSuggestionsAdopted": null,
    "dictionarySummary": {
      "p0": "integer"
    },
    "localDictionaryHelp": null,
    "sessionDictionaryHelp": null,
    "ruleFileTooLarge": null,
    "rulesImported": {
      "p0": "integer",
      "p1": "integer"
    },
    "importRulesLabel": null,
    "exportRules": null,
    "ruleCategory": null,
    "ruleTerm": null,
    "ruleHasReplacement": null,
    "ruleReplacement": null,
    "ruleMessage": null,
    "addRule": null,
    "ruleTermRequired": null,
    "addRuleScopeHelp": null,
    "confirmUniversalRule": null,
    "deleteRule": null,
    "unconfirmedAllowlist": {
      "p0": "text"
    },
    "confirmUniversalAllowlist": null,
    "universalAllowlistLabel": null,
    "scopedAllowlistEntry": {
      "p0": "text",
      "p1": "text"
    },
    "scopeDocument": null,
    "scopeSelection": null,
    "scanBusy": null,
    "startScan": null,
    "languageCoverageTitle": null,
    "languageCoverageEntry": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text",
      "p4": "text"
    },
    "languageRegionUnknown": null,
    "languageOriginSource": null,
    "languageOriginExplicit": null,
    "languageOriginExplicitMixed": null,
    "universalBuiltinRules": null,
    "noDictionaryScopeExclusions": null,
    "oldResultsHelp": null,
    "allCategories": null,
    "selectLocatedCategoryResults": null,
    "clearSelection": null,
    "annotateSelected": null,
    "ignoreSelected": null,
    "replacementSuggestion": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "manualFormattingReviewSuffix": null,
    "findingRecorded": null,
    "findingLocationUnavailable": null,
    "locateFinding": null,
    "findingExpired": null,
    "ruleScopeSupported": null,
    "ruleScopeInapplicable": null,
    "ruleScopeUnknown": null,
    "ruleDependencyMissing": null
  },
  "knowledge": {
    "locationMapped": null,
    "locationNeedsRelocation": null,
    "locationAmbiguous": null,
    "targetExpired": null,
    "targetUnavailable": null,
    "targetValid": null,
    "targetMissing": null,
    "paragraphLabelMissing": null,
    "addressInvalid": null,
    "externalLink": null,
    "formStableId": null,
    "formSourceRelative": null,
    "formLibraryPath": null,
    "formAbsolutePath": null,
    "untitledNoteFallback": null,
    "layoutNeedsPagedPreview": null,
    "title": null,
    "proofreadingApiUnavailable": null,
    "diagnosticBasisChanged": null,
    "propertyOwnerOpenedNoSource": null,
    "sourceOpenedBodyChanged": null,
    "copied": null,
    "checkCompleteChanges": null,
    "operationCreate": null,
    "operationWrite": null,
    "operationUpdate": null,
    "operationRecycle": null,
    "operationRestore": null,
    "operationRemoveOriginal": null,
    "operationMoveOut": null,
    "operationMoveToNew": null,
    "operationBackupTo": null,
    "operationWriteImport": null,
    "operationUpdateStyle": null,
    "recyclePreviewDescription": null,
    "copyPreviewDescription": null,
    "sharedDraftPreviewDescription": null,
    "fileChangeCount": {
      "p0": "integer"
    },
    "changeFallback": null,
    "byteCount": {
      "p0": "text"
    },
    "selectedRangeChanges": null,
    "originalContent": null,
    "afterApply": null,
    "targetSourceElement": null,
    "targetSourceRange": null,
    "targetPdfRectangle": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text",
      "p4": "text"
    },
    "targetImageRectangle": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text"
    },
    "targetMediaTicks": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text"
    },
    "exactTargetFrozenByPreparation": null,
    "beforeChange": null,
    "afterChange": null,
    "discussionBody": {
      "p0": "text"
    },
    "discussionState": {
      "p0": "text"
    },
    "suggestedText": {
      "p0": "text"
    },
    "suggestionState": {
      "p0": "text"
    },
    "notRegistered": null,
    "templateName": {
      "p0": "text"
    },
    "templatePurpose": {
      "p0": "text"
    },
    "sourcePath": {
      "p0": "text"
    },
    "wholeTemplateNoParameters": null,
    "parameterRequired": null,
    "parameterDefaultNone": null,
    "parameterDefaultBoolean": {
      "p0": "text"
    },
    "parameterDefaultValue": {
      "p0": "text"
    },
    "emptyString": null,
    "parameterDefaultInPreparedResult": null,
    "parameterSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text"
    },
    "parameterMarkup": null,
    "parameterString": null,
    "parameterBoolean": null,
    "parameterInteger": null,
    "templateRegistrationChanges": null,
    "fileContent": null,
    "annotationChanges": null,
    "newAnnotation": null,
    "bodyChanges": null,
    "suggestionStatus": null,
    "suggestionReconfirmDescription": null,
    "newTarget": {
      "p0": "text"
    },
    "sourceBefore": null,
    "sourceAfter": null,
    "annotationBefore": null,
    "annotationAfter": null,
    "discussionBefore": null,
    "discussionAfter": null,
    "changeDescription": null,
    "target": null,
    "selectedText": null,
    "completeNativeLink": null,
    "discussionStatus": null,
    "storedExcerpt": null,
    "suggestionText": null,
    "lossesAndUnsupportedContent": null,
    "preparedResultFixed": null,
    "viewPreparedDetails": null,
    "confirmApply": null,
    "previousOperationUnconfirmed": null,
    "preparingExactChanges": null,
    "openCurrentNoteFirst": null,
    "switchToEditingForReferences": null,
    "inputEnteredSharedDraft": null,
    "draftOrNoteChangedDuringPreparation": null,
    "cancelledInputRetained": null,
    "draftChangedBeforeConfirmation": null,
    "operationUnconfirmedRetained": null,
    "operationIncomplete": {
      "p0": "text"
    },
    "operationCompleted": null,
    "originalOperationStatus": {
      "p0": "text"
    },
    "convertNativeLink": null,
    "convertPotentialLink": null,
    "openSelectedCandidate": null,
    "selectExactLinkTarget": null,
    "noteTitle": null,
    "nameField": null,
    "headingText": null,
    "stableLabel": null,
    "excludeTarget": null,
    "excludeExactTargetDescription": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "scopeThisNote": null,
    "scopePersonalLibrary": null,
    "readOnlyDiscoveryNoWritableRange": null,
    "readingCanViewCandidates": null,
    "ignoreTerm": null,
    "ignoreExactTermDescription": {
      "p0": "text",
      "p1": "text"
    },
    "potentialLinkTargets": null,
    "linkProblemHint": {
      "p0": "text"
    },
    "potentialLinkHints": null,
    "mentionCandidateTargetCount": {
      "p0": "text",
      "p1": "integer"
    },
    "overlappingRangeOverflow": {
      "p0": "integer"
    },
    "issueHintPreferenceSaveFailed": null,
    "showBodyIssueHints": null,
    "linkIndexUnavailable": null,
    "authorizedScanPartialKnownLinks": null,
    "authorizedScanComplete": null,
    "ordinaryNoteLinks": null,
    "bibliographyCitations": null,
    "currentNoteCrossReferences": null,
    "propertyRelationships": null,
    "relationshipCategory": null,
    "inDocumentAndUnclassifiedReferences": null,
    "referenceClassificationDescription": null,
    "currentNativeInternalReference": null,
    "internalLinkSourceSlot": null,
    "nativeReferenceSourceUnclassified": null,
    "outgoingLinks": null,
    "idBacklinks": null,
    "currentPathResolvedIncoming": null,
    "scopeHasNoLinks": null,
    "noneFoundScanIncomplete": null,
    "authorizedTitleOriginalBodyText": {
      "p0": "text"
    },
    "copyAddress": null,
    "copyCompleteLink": null,
    "linkConversionForm": null,
    "convert": null,
    "convertLinkForm": null,
    "linkChangedBeforeCopy": null,
    "copySelectedAddress": null,
    "copySelectedCompleteLink": null,
    "linkBasisChangedBeforeCopy": null,
    "copyStableAppUri": null,
    "copyStableNativeTypstLink": null,
    "copyWebDeepLinkUnavailable": null,
    "webDeepLinkRoutesUnconfigured": null,
    "updateLinkTextToCurrentTitle": null,
    "updateSelectedLinkDisplayText": null,
    "readingCanCopyLinks": null,
    "linkQuickConversionUnavailable": null,
    "linksInReadingPreview": null,
    "compiledDisplayLinksDescription": null,
    "previewNoDisplayLinks": null,
    "readOnlyDisplayOccurrence": {
      "p0": "integer"
    },
    "copyDisplayedAddress": null,
    "outgoingPropertyReferences": null,
    "incomingPropertyReferences": null,
    "structuredReferencesDescription": null,
    "propertyReferenceScanPartial": null,
    "scopeHasNoPropertyReferences": null,
    "structuredProperty": null,
    "fieldLocationDetails": null,
    "mentionHintPreferenceSaveFailed": null,
    "showBodyDoubleUnderlineHints": null,
    "titlesNamesStableFragments": null,
    "noteTitlesNamesOnly": null,
    "stableFragmentsOnly": null,
    "candidateScope": null,
    "exclusionRuleScope": null,
    "mentionScanDescription": null,
    "allMentionTargetsListed": null,
    "mentionScanUnavailable": null,
    "mentionScanPartialAllKnown": null,
    "authorizedScanCompleted": null,
    "scopeHasNoPotentialLinks": null,
    "moreOverlapsSuffix": null,
    "resourceRegion": null,
    "selectActualResourceRegionDescription": null,
    "resourcePreviewUnavailable": null,
    "annotationFileStatus": {
      "p0": "text"
    },
    "addIndependentAnnotation": null,
    "currentExactSelection": null,
    "currentSelectedElement": null,
    "mediaRegionTarget": null,
    "captureCurrentSelection": null,
    "sourceRangeValidationHint": {
      "p0": "integer",
      "p1": "integer",
      "p2": "text"
    },
    "saveSourceThenReselect": null,
    "revalidateExactSourceOnCommit": null,
    "selectExactSourceRange": null,
    "purpose": null,
    "discussionPlaceholder": null,
    "replacementTextPlaceholder": null,
    "acceptSuggestionTransactionDescription": null,
    "prepareSaveAnnotation": null,
    "annotationContentRequired": null,
    "selectExactResourceRegion": null,
    "selectionSourceVersionChanged": null,
    "selectionElementRoleUnverified": null,
    "saveIndependentAnnotation": null,
    "discussionsAndSuggestions": null,
    "noReadableAnnotations": null,
    "reopenDiscussion": null,
    "resolveDiscussion": null,
    "updateDiscussionStatus": null,
    "returnToTarget": null,
    "sourceVersionChangedDiscussionRetained": null,
    "returnToMediaTarget": null,
    "currentNoteChangedDiscussionRetained": null,
    "exactMediaTargetUnavailable": null,
    "relocateToCurrentTarget": null,
    "selectCurrentExactResourceRegion": null,
    "selectCurrentExactTarget": null,
    "checkAndAccept": null,
    "applySuggestionAndAcceptance": null,
    "rejectChangeSuggestion": null,
    "reconfirmSuggestionTargetText": null,
    "reconfirmSuggestionDescription": null,
    "reconfirmedSuggestionText": null,
    "captureCurrentExactSelection": null,
    "selectedUtf16Range": {
      "p0": "integer",
      "p1": "integer"
    },
    "noExactSelection": null,
    "selectTargetBeforeCapture": null,
    "prepareReconfirmation": null,
    "saveSourceReselectSuggestion": null,
    "reconfirmSuggestionTargetAndText": null,
    "replyPlaceholder": null,
    "replyAnnotationLabel": {
      "p0": "text"
    },
    "saveReply": null,
    "saveAnnotationReply": null,
    "noteNodeActions": null,
    "nodeActionsDescription": null,
    "nodeActionsRequireLibraryNote": null,
    "newOrCopyName": null,
    "targetParentFullPath": null,
    "copyRetainUnmigratedReferences": null,
    "copyLossDescription": null,
    "saveDraftBeforeNodeAction": null,
    "copyIndependentNode": null,
    "libraryBackup": null,
    "libraryBackupDescription": null,
    "backupPathPlaceholder": null,
    "backupTargetFullPath": null,
    "prepareBackup": null,
    "createLibraryBackup": null,
    "recycleBin": null,
    "recycleBinDescription": null,
    "noReadableRecoveryRecords": null,
    "restoreName": null,
    "restoreParentDirectory": null,
    "prepareRestore": null,
    "restoreNoteNode": null,
    "exactIntegerPlaceholder": null,
    "updateNativeTemplateRegistration": null,
    "registerCurrentNoteAsTemplate": null,
    "nativeTemplateRegistration": null,
    "templateRegistrationDescription": null,
    "templateNameLabel": null,
    "templatePurposeLabel": null,
    "saveBeforeTemplateRegistration": null,
    "parameterRangeCount": {
      "p0": "integer"
    },
    "parameterStringLiteral": null,
    "parameterBooleanLiteral": null,
    "parameterIntegerLiteral": null,
    "removeParameter": null,
    "parameterNamePlaceholder": null,
    "completeStringLiteral": null,
    "parameterName": null,
    "parameterType": null,
    "allowNone": null,
    "requiredNoDefault": null,
    "provideDefault": null,
    "defaultNone": null,
    "defaultValue": null,
    "defaultContent": null,
    "addSelectionAsParameter": null,
    "saveSelectCompleteParameterRange": null,
    "existingParameterSourceChanged": null,
    "unusedParameterNameRequired": null,
    "parameterRangeOverlap": null,
    "defaultIntegerExactDecimal": null,
    "clearParameterRangesReselect": null,
    "prepareTemplateRegistrationUpdate": null,
    "prepareTemplateRegistration": null,
    "openSaveNativeNoteFirst": null,
    "templateNameRequired": null,
    "parameterSourceVersionChanged": null,
    "registerCurrentNativeNote": null,
    "registerNewTemplateInstead": null,
    "templateCreationDescription": null,
    "noCreationTemplates": null,
    "targetParentDirectory": null,
    "templateSourceVersionUnavailable": null,
    "updateCurrentTemplateRegistration": null,
    "useTemplateDefault": null,
    "omitParameter": null,
    "provideText": null,
    "useNone": null,
    "parameterInputMode": {
      "p0": "text"
    },
    "parameterValue": null,
    "nativeTemplateSource": null,
    "previewTemplate": null,
    "templateParametersOrDraftChanged": null,
    "prepareCreateAndOpen": null,
    "createNoteFromNativeTemplate": null,
    "graphBasisChanged": null,
    "authorSourceOpenedBodyChanged": null,
    "authorSourceOpenedEditField": {
      "p0": "text"
    },
    "headingBasisChanged": null,
    "generatedHeadingSourceUnavailable": null,
    "stopWaiting": null,
    "scanWaitStopped": null,
    "knowledgePanel": null,
    "relationships": null,
    "graph2d": null,
    "headingStructure": null,
    "insertCitation": null,
    "potentialLinks": null,
    "proofreading": null,
    "files": null,
    "templates": null,
    "originalOperationUnconfirmed": {
      "p0": "text"
    },
    "checkOriginalOperation": null,
    "openNoteToViewKnowledge": null,
    "openCurrentNoteLocalGraph": null,
    "citationBasisChanged": null,
    "readingAuthorizedKnowledge": null,
    "readBasisChanged": null,
    "scanFailedLastResultStale": {
      "p0": "text"
    },
    "committedDeliveryPending": null,
    "committedStatusMismatch": null
  },
  "export": {
    "formatDoc": null,
    "formatWps": null,
    "formatPdfWithQueries": null,
    "formatNative": null,
    "formatBibtex": null,
    "formatRis": null,
    "formatExactTypst": null,
    "externalConversionHostDescription": null,
    "conversionLossCount": {
      "p0": "integer"
    },
    "fileSizeLimit": null,
    "fileReadFailedInputRetained": null,
    "viewFrozenInputFullPreview": null,
    "detailFormat": null,
    "detailLayoutTarget": null,
    "detailParagraphCount": null,
    "detailResultRowCount": null,
    "detailColumnOrder": null,
    "detailResultRows": null,
    "detailWorksheet": null,
    "detailName": null,
    "detailPath": null,
    "detailSourceByteLength": null,
    "detailFile": null,
    "detailFileCount": null,
    "detailCompleteness": null,
    "detailFreshness": null,
    "detailDisplayLimited": null,
    "detailStylePolicy": null,
    "detailPublicationProperties": null,
    "detailOriginalRecordKey": null,
    "detailCompleteOriginalRecord": null,
    "detailUnknownFieldsRetained": null,
    "detailFieldProvenance": null,
    "detailOriginalField": null,
    "detailFieldConflicts": null,
    "detailEmbeddedExactOriginal": null,
    "detailExternalStandardValue": null,
    "selectNativePackage": null,
    "binaryDownloadUnavailable": null,
    "title": null,
    "noteInputFrozen": {
      "p0": "text",
      "p1": "integer"
    },
    "viewCurrentNativeSource": null,
    "generateFile": null,
    "embeddedQueryResultsFrozen": {
      "p0": "integer"
    },
    "queryInputFrozen": {
      "p0": "text",
      "p1": "integer",
      "p2": "text",
      "p3": "text",
      "p4": "text"
    },
    "completeScope": null,
    "partialScope": null,
    "resultLimitSuffix": null,
    "freshnessUnconfirmedSuffix": null,
    "useOutputTemplateStyle": null,
    "retainNativeNoteStyle": null,
    "outputFormat": null,
    "reviewCommentsPendingChanges": null,
    "wordReviewSavedBodyRequired": null,
    "includeResolvedComments": null,
    "recheckExecutionSoftware": null,
    "externalConversionSoftware": null,
    "legacyOutputConversionDescription": null,
    "legacyImportConversionDescription": null,
    "generateViewPreview": null,
    "confirmFile": null,
    "downloadConfirmedFile": null,
    "cancelExternalConversion": null,
    "optionalOfficeTemplate": null,
    "acceptListedOutputLosses": null,
    "importWordNativeBibliography": null,
    "importCopyNamePlaceholder": null,
    "inspectOriginalPreviewImport": null,
    "createPreviewedCopy": null,
    "importFormat": null,
    "originalFile": null,
    "importLocation": null,
    "newCopyDirectoryName": null,
    "importOriginalAndIdentityDescription": null,
    "acceptImportPlanLosses": null,
    "selectionChangedGenerateNewFrozenFile": null,
    "failureInputOriginalRetained": {
      "p0": "text"
    },
    "checkingExecutionHost": null,
    "noBackendForDirection": null,
    "originalBackendDirectionUnavailable": null,
    "checkingExecutionSoftwareDirection": null,
    "directionUnavailable": {
      "p0": "text"
    },
    "legacyBackendNotReported": null,
    "backendDirectionCapabilitiesIncomplete": null,
    "externalCancellationRequested": null,
    "notePropertiesUnreadable": null,
    "checkingTemplateNoNewOutput": null,
    "readingTemplateSlots": null,
    "templateSlotsUnrecognized": null,
    "templateStandardSlotsChecked": null,
    "templateCheckedChooseContent": null,
    "templateCheckFailedNoOutput": null,
    "selectedTemplate": null,
    "removeTemplate": null,
    "recheckTemplate": null,
    "templateNotAccepted": null,
    "templateNoFillableSlots": null,
    "templateSlotUnsupported": null,
    "retainTemplateContent": null,
    "noteBody": null,
    "propertyChoice": {
      "p0": "text"
    },
    "fixedTextThisOutput": null,
    "frozenQueryResultThisOutput": null,
    "retainExistingMapping": {
      "p0": "text"
    },
    "slotContentControl": null,
    "slotCellName": null,
    "slotNamedRange": null,
    "slotFixedText": {
      "p0": "text"
    },
    "externalBackendUnavailable": null,
    "checkingOriginalOutput": null,
    "generatingVerifyingFrozenFile": null,
    "generatedFileSize": {
      "p0": "text",
      "p1": "text"
    },
    "fileInformation": null,
    "fileId": {
      "p0": "text"
    },
    "fileConfirmedSameBytes": null,
    "exactFileGeneratedAwaitingConfirmation": null,
    "confirmingSamePreviewedFile": null,
    "fileConfirmedDownloadable": null,
    "receivingVerifyingConfirmedFile": null,
    "confirmedBytesHandedToBrowser": null,
    "uploadedOriginalRetained": {
      "p0": "text",
      "p1": "text"
    },
    "checkingWordCaptionsObjects": null,
    "checkingBibliographyRecordsMapping": null,
    "wordCaptionAnalysisIncomplete": null,
    "wordOriginalCheckedCaptionDescription": null,
    "bibliographyRecordCount": {
      "p0": "integer"
    },
    "viewBibliographyRecordsProvenanceConflicts": null,
    "bibliographyConflictCount": {
      "p0": "integer"
    },
    "bibliographyConflictsRetained": null,
    "bibliographyMappingChecked": null,
    "captionProposalUnavailable": null,
    "completeConflictFreeMappingRequired": null,
    "recheckWordCaptions": null,
    "recheckBibliographyOriginal": null,
    "wordCaptionCandidateCount": {
      "p0": "integer"
    },
    "captionPairingDescription": null,
    "noPairableSeqCaptions": null,
    "chooseCaptionOwner": null,
    "chooseCaptionKind": null,
    "chooseCaptionPosition": null,
    "captionKind": null,
    "captionPosition": null,
    "captionBodyEditable": null,
    "confirmCaptionPairing": null,
    "originalLocationRetainedAwaitingPreview": null,
    "finishOriginalInspectionBeforePrepare": null,
    "importLocationAndNameRequired": null,
    "checkingOriginalPreparingImport": null,
    "wordImportReviewCounts": {
      "p0": "integer",
      "p1": "integer"
    },
    "wordRevisionsBaselineDescription": null,
    "bodyPreviewTruncated": null,
    "unlocatedRetainedOnOriginal": null,
    "insertionPointOrReply": null,
    "viewExternalConversionOriginalIntermediate": null,
    "importPlanPrepared": null,
    "committingSameImportPlan": null,
    "importCommittedOpenedActualNote": null,
    "importCommittedActualCopyDirectory": {
      "p0": "text"
    },
    "importCommittedCannotOpenActualCopy": null,
    "importCommittedReceiptLocationMissing": null,
    "xlsxTemplateDescription": null,
    "officeTemplateDescription": null,
    "nativePackageDescription": null,
    "formatNoOfficeTemplate": null,
    "checkOriginalOutput": null,
    "viewGeneratedFile": null,
    "checkOriginalConfirmation": null,
    "downloadSameFileAgain": null,
    "checkOriginalImportPreview": null,
    "refreshImportedCopy": null,
    "checkOriginalImportResult": null,
    "requestingCancellation": null,
    "openNoteBeforeOutputImport": null
  },
  "hostedLibrary": {
    "fullConfigurationSource": null,
    "recoveryCacheRemovalFailed": null,
    "catalogRoleEligibilityMissing": null,
    "configurationRole": null,
    "configurationAndDefaultStyle": null,
    "configurationSeparateFromBody": null,
    "styleExecutionGranted": null,
    "styleExecutionNotGranted": null,
    "roleUnreadable": null,
    "originalOperationNeedsCheck": null,
    "selectRoleReadExactConfiguration": null,
    "operationIncompleteInputRetained": null,
    "readRoleOrSourceMismatch": null,
    "serverBasisChangedCompare": null,
    "exactConfigurationRead": null,
    "readButRecoveryUnavailable": null,
    "newInputOriginalRequestFrozen": null,
    "inputRetainedNotPrepared": null,
    "inputRecoveryRequiredBeforeSend": null,
    "readWritableConfigurationFirst": null,
    "originalOperationPersistenceFailed": {
      "p0": "text"
    },
    "checkPreparedPreviewContextChanged": null,
    "planPreparedCheckExactSource": null,
    "originalOperationStatus": {
      "p0": "text"
    },
    "operationCommittedRereadBasis": null,
    "operationEndedRereadBasis": null,
    "receiptCacheUpdateFailed": {
      "p0": "text",
      "p1": "text"
    },
    "recoveryUnparseable": null,
    "discardCorruptRecovery": null,
    "configurationInstalled": null,
    "roleNotInstalledExplicitCreate": null,
    "automaticallyApplyDefaultStyle": null,
    "enableHostedStyle": null,
    "nativeStyleControls": null,
    "styleControlLabel": {
      "p0": "text"
    },
    "styleControlsSourceBoundary": null,
    "unmappedOriginalControl": {
      "p0": "text",
      "p1": "text"
    },
    "discardOriginalControlInput": {
      "p0": "text"
    },
    "discardControlInputUseSource": null,
    "siblingReorderGranted": null,
    "siblingReorderNotGranted": null,
    "sharedProcessingSuggestions": null,
    "sharedProcessingAndVocabulary": null,
    "sharedProcessingDescription": null,
    "settingsVersionUnsupported": null,
    "addSharedProcessingSuggestion": null,
    "defaultProcessingLanguages": null,
    "processingRuleSummary": {
      "p0": "integer",
      "p1": "integer"
    },
    "processingSettingsCannotParseSafely": null,
    "fullNativeStyleSource": null,
    "fullJsonConfigurationSource": null,
    "configurationBasisChangedBothRetained": null,
    "originalReadBasis": null,
    "currentServerConfiguration": null,
    "confirmCurrentSourceAsNewBasis": null,
    "checkOriginalBeforeNewBasis": null,
    "hostedAuthorSiblingOrder": null,
    "authorSiblingOrder": null,
    "authorOrderDescription": null,
    "authorOrderParent": null,
    "readCompleteAuthorChildren": null,
    "childrenOrSettingsBasisChanged": null,
    "noAuthorizedNavigationParent": null,
    "childrenIncompleteCannotReorder": null,
    "jsonIncomplete": null,
    "parentOrderNotReferenceArray": null,
    "originalStableObject": null,
    "jsonChangedInputNotOverwritten": null,
    "navigationOrdersInvalid": null,
    "authorOrderAction": {
      "p0": "text",
      "p1": "text"
    },
    "readConfiguration": null,
    "prepareConfigurationChanges": null,
    "originalConfigurationReceipt": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "committedFactNotCurrentBasisSuffix": null,
    "notTreatedAsSavedSuffix": null,
    "checkOriginalConfigurationOperation": null,
    "configurationBeforeOriginalPlan": null,
    "configurationAfterOriginalPlan": null,
    "originalPlanLibraryStyle": {
      "p0": "text"
    },
    "styleEnabled": null,
    "styleDisabled": null,
    "inputDiffersFromFrozenProposal": null,
    "queryOriginalConfigurationOperation": null,
    "retryOriginalPrepareRequest": null,
    "endOriginalOperationKeepInput": null,
    "retryOriginalCommitRequest": null,
    "confirmOriginalConfigurationPlan": null
  },
  "hostedLinks": {
    "targetCurrentlyUnavailable": null,
    "targetNotFoundInAuthorizedScope": null,
    "targetOrFragmentAmbiguous": null,
    "targetFragmentMissing": null,
    "originalAddressInvalid": null,
    "externalAddress": null,
    "inDocumentReference": null,
    "propertyOwnerOpenedNoExactSource": null,
    "sourceNoteOpenedBodyChanged": null,
    "readLinksMentions": null,
    "stopWaitingForScan": null,
    "scanWaitStopped": null,
    "authorizedScanScopeDescription": null,
    "linksAndPotentialMentions": null,
    "scanFailedRetainedResultStale": null,
    "readIncompleteDraftLinksRetained": null,
    "authorizationChangedReconnect": null,
    "openAuthorizedNoteFirst": null,
    "fieldOrDictionaryScopeUnconfirmed": null,
    "linkScopeOrFormatUnconfirmed": null,
    "linksReadForAuthorizedScope": null,
    "scanIncompleteConfirmedResultsOnly": null,
    "draftOrDisplayBasisChanged": null,
    "inputChangedBeforeConversion": null,
    "conversionRequiresWritableCheckedDraft": null,
    "conversionAddedToDraftUndo": null,
    "draftChangedBeforeCopy": null,
    "copyReceiptOriginalLinkMismatch": null,
    "fullNativeLinkCopied": null,
    "targetAddressCopied": null,
    "openAuthorizedTarget": null,
    "openSourceNote": null,
    "selectSourceOccurrence": null,
    "linkAddressForm": {
      "p0": "text"
    },
    "retainOriginal": null,
    "convertThisLink": null,
    "copyTargetAddress": null,
    "mentionTextRange": {
      "p0": "text",
      "p1": "integer",
      "p2": "integer"
    },
    "openCandidate": null,
    "convertRangeToLink": {
      "p0": "text",
      "p1": "text"
    },
    "excludeTargetDescription": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "pageAuthorizationScope": null,
    "ignoreTermDescription": {
      "p0": "text",
      "p1": "text"
    },
    "mentionNoUniqueWritableRange": null,
    "relationshipGraph": null,
    "authorSourceOpenedEditAuthorizedField": {
      "p0": "text"
    },
    "generatedHeadingAddressUnavailable": null,
    "stableIdBacklinks": null,
    "currentPathIncomingLinks": null,
    "partialScanNoConfirmedResults": null,
    "authorizedScopeNoResults": null,
    "compiledHtmlLinks": null,
    "compiledOccurrenceReadOnly": null,
    "propertyReferences": null,
    "authorizedExactFieldReferencesOnly": null,
    "propertyReferenceResolutionIncomplete": null,
    "showPotentialMentions": null,
    "potentialMentions": null,
    "potentialMentionDescription": null,
    "titlesNamesOnly": null,
    "textOrDictionaryIncomplete": null,
    "logicalFragmentPartiallyScanned": null
  },
  "relationshipDiagnostics": {
    "personalRulePreview": null,
    "personalRulePreviewSummary": {
      "p0": "integer"
    },
    "savePersonalRule": null,
    "ruleSaveFailedPreviewRetained": null,
    "personalRuleCount": {
      "p0": "integer"
    },
    "ruleIgnoreIssue": null,
    "ruleExpectedIsolation": null,
    "ruleIgnoreTerm": null,
    "ruleExcludeTarget": null,
    "scopeAuthorizedRange": null,
    "removeRule": null,
    "preferenceSaveFailedRetry": null,
    "undoPreferenceChange": null,
    "preferenceSaveFailedOriginalRetained": null,
    "issueMissingInternalFragment": null,
    "issueAmbiguousTargetOrFragment": null,
    "issueUnavailableTargetOrFragment": null,
    "relationshipDiagnostics": null,
    "notScannedRefresh": null,
    "scanScopeSummary": {
      "p0": "text",
      "p1": "integer"
    },
    "declaredScopeComplete": null,
    "scanIncompleteIsolationUnproven": null,
    "relationshipResultTabs": null,
    "visibleKnownIssueCounts": {
      "p0": "integer",
      "p1": "integer"
    },
    "searchNoMatch": null,
    "filterNoResults": null,
    "emptyAuthorizedScope": null,
    "noLinkIssuesInScope": null,
    "partialScanNoIssues": null,
    "propertyOwnerNoExactSource": {
      "p0": "text"
    },
    "locateSource": null,
    "targetExistsFragmentIndependent": null,
    "openTargetNoteOnly": null,
    "ignoreThisIssue": null,
    "ignoreIssueScopeDescription": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "ignoredActualConnectionRetained": null,
    "visibleCheckedNodeCounts": {
      "p0": "integer",
      "p1": "integer"
    },
    "filterNoKnownResults": null,
    "authorizedNodeNoDirectory": null,
    "resultsGroup": null,
    "stateActuallyIsolated": null,
    "stateInvalidOutgoing": null,
    "stateIncompleteIsolationUnproven": null,
    "stateConnected": null,
    "nodeConnectionSummary": {
      "p0": "text",
      "p1": "integer",
      "p2": "integer",
      "p3": "integer",
      "p4": "text",
      "p5": "text"
    },
    "noKnownIncomingSuffix": null,
    "expectedIsolationSuffix": null,
    "markExpectedIsolation": null,
    "exactObjectDescription": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "tabLinkIssues": null,
    "tabIsolatedNodes": null,
    "searchDiagnostics": null,
    "clearSearch": null,
    "issueGrouping": null,
    "groupByTarget": null,
    "groupBySource": null,
    "groupByOccurrence": null,
    "issueStatus": null,
    "allIssues": null,
    "isolationFilter": null,
    "isolatedInvalidIncomplete": null,
    "noIncomingIndependentFilter": null,
    "isolationLayout": null,
    "groupByDirectory": null,
    "includeIgnoredIssues": null
  },
  "error.core": {
    "ioFailure": null,
    "jsonFailure": null,
    "committedDraftUpdateUnavailable": null,
    "windowsFileProtectionFailed": null,
    "retainForeignDeviceState": null,
    "desktopPreferenceRevisionChanged": null,
    "actorFeatureUnavailable": null,
    "actorLibraryUnbound": null,
    "actorFeatureNotPrepared": null,
    "actorFeaturePlanUnavailable": null,
    "actorFeatureWorkspaceMismatch": null,
    "actorLibraryWorkspaceChanged": null,
    "competingSettingsInputs": null,
    "missingSettingsDependency": null,
    "originalSettingsChanged": null,
    "snapshotFileCount": {
      "limit": "integer"
    },
    "snapshotLimitUnsupported": null,
    "recoveryInstallationUnresolved": {
      "operationId": "text"
    },
    "pendingOriginalOperation": {
      "operationId": "text"
    },
    "testInterrupted": {
      "point": "text"
    },
    "concurrentSemanticDependency": {
      "object": "text"
    },
    "changedSemanticDependency": {
      "object": "text"
    },
    "originalWriterEvidenceRequired": null,
    "existingProfilePhysicalIdentityChanged": null,
    "existingProfileDeviceIdentityChanged": null
  },
  "error.core.authorOrder": {
    "siblingOrderRequiresCanonicalNodeRefOrDirectoryRefIdentities": null,
    "workspaceSettingsRequireObjectWithVersion1": null,
    "navigationOrdersMustObject": null,
    "oneSettingsObjectCannotOrderMultipleWorkspaces": null,
    "eachParentOrderMustArrayOfTypedReferences": null,
    "navigationOrderExceeds5000MemberBudget": null,
    "orderedChildMustTypedReference": null,
    "orderedChildrenMustUniqueSameWorkspaceIdentitiesDistinctFromTheirParent": null,
    "navigationOrderBelongsToAnotherWorkspace": null,
    "orderedParentBelongsToAnotherWorkspace": null,
    "parentNeedsOneCurrentAdmittedNavigationIdentity": null,
    "parentHasNoLivePlacement": null,
    "previouslyCommittedSettingsMissingRecoverOriginalObjectBeforeAuthorReordering": null,
    "readExactNavigationSettingsSnapshotFirst": null,
    "orderBasisBelongsToAnotherObject": null,
    "previouslyCommittedSettingsCannotRecreatedFromEmptyOrderBasis": null,
    "reorderingRequiresEveryCurrentAdmittedDirectChildExactlyOnce": null,
    "cancelRequiresExactOriginalNavigationSettingsPlan": null,
    "originalInstallationMayHaveEffectsInspectRecoveryInstead": null,
    "recoverMissingCommittedSettingsBeforeWritingNewAuthorOrder": null,
    "reorderingRequiresCompleteCurrentAdmittedDirectChildSet": null,
    "orderedParentLostPlacement": null,
    "siblingInventoryIncomplete": null,
    "siblingDirectoryObservationExceededBudget": null
  },
  "error.core.backend": {
    "namespaceComponentTooLong": null,
    "invalidWindowsOrdinalComparisonResult": null,
    "pathTooLong": null,
    "reparseOfflineOrCloudRecallObjectsNotQualifiedForBackend": null,
    "fileObjectHasWrongType": null,
    "filesWithHardLinkAliasesCannotWrittenByBackend": null,
    "cannotObtainStableVolumeGUIDPath": null,
    "directoryEnumerationReturnedIncompleteData": null,
    "truncatedDirectoryEntry": null,
    "invalidDirectoryEntryLength": null,
    "invalidDirectoryEntryOffset": null,
    "directoryEntryOverflow": null,
    "onlyExplicitLocalDrivePathsSupported": null,
    "selectedLocalVolumeCannotQualified": null,
    "writingLimitedToLocalNTFSVolumes": null,
    "pathOutsideProtectedVolume": null,
    "leafPathRequired": null,
    "directoryCrossedProtectedVolume": null,
    "sameObjectMovesRequireOneLocalNTFSVolume": null,
    "directoryCannotMovedIntoItselfOrDescendant": null,
    "invalidVolumePath": null,
    "expectedRelativeSourceDescendant": null,
    "missingPlacementFilename": null,
    "missingDescendantFilename": null,
    "missingRetirementFilename": null,
    "nonUTF8NamespaceComponent": null,
    "invalidNamespaceParticipantCount": null,
    "tooManyPlannedDirectories": null,
    "explicitLocalNTFSPathsRequired": null,
    "compoundPlacementRequiresOneNTFSVolume": null,
    "compoundRootsAndTargetParentsMustIndependent": null,
    "plannedDirectoryLacksAnchor": null,
    "compoundDirectoryCrossedProtectedVolume": null,
    "missingNamespaceParticipant": null,
    "missingSourceRoot": null,
    "missingFinalSourceRoot": null,
    "finalGuardNeedsBasenames": null,
    "finalParentNotRetained": null,
    "originalFinalSourceNotRetained": null,
    "finalSourceCanonicalWitnessNotOriginalFile": null,
    "finalSourceDirectoryChangedDuringGuardHandoff": null,
    "originalMovingRootNotRetained": null,
    "movingTargetHasNoParent": null,
    "movingTargetParentNotRetained": null,
    "movingTargetHasNoUTF8Name": null,
    "missingSourceParent": null,
    "sourceParentNotRetained": null,
    "plannedDirectoryHasNotBeenMaterialized": null,
    "retainedDirectoryLacksParent": null,
    "directoryParentNotProtected": null,
    "missingNamespaceParent": null,
    "plannedDirectoryAlreadyOccupied": null,
    "createdDirectoryParentNotProtected": null,
    "invalidDirectoryName": null,
    "outputParentNotProtected": null,
    "windowsBackendRequired": null,
    "mVPWriteBackendRequiresWindowsLocalNTFS": null,
    "controlledRootRequired": null,
    "descriptorAuthorityRequired": null,
    "deviceAuthenticationKeyUnavailable": null,
    "entryBindingUnavailable": null,
    "unsupportedStorageProfile": null,
    "deviceBindingUnsupported": null,
    "deviceAuthorityRequired": null,
    "deviceProtectionUnavailable": null,
    "existingDeviceIdentityUnavailable": null,
    "entryLeafRequired": null,
    "entryParentRequired": null,
    "privateRecordChanged": null,
    "privateNamespaceBudget": null,
    "unsupportedPrivateEntry": null,
    "committedStorageProfileUnsupported": null,
    "committedPlanMissing": null,
    "committedPlanChanged": null,
    "acceptedDecisionMissing": null,
    "committedNodeIdentityMissing": null,
    "committedBirthIncomplete": null,
    "committedObservationsMissing": null,
    "ambiguousRevisionFacts": null,
    "observationSetChanged": null,
    "resourceBirthIncomplete": null,
    "sourceDescendantPlacementChanged": null
  },
  "error.core.captureDraft": {
    "unpairedUTF16InputRetainedCompleteItBeforeCreatingUTF8AuthorSource": null,
    "captureRecoveryExceedsBoundedRecordOrOwnerDomainBudget": null,
    "captureIdentifiersRequireCanonicalLowercaseUUIDs": null,
    "captureRevisionExhausted": null,
    "captureTypeIDsInvalidOrDuplicated": null,
    "captureFieldIdsInvalidOrDuplicated": null,
    "captureTemplateIdentityInvalid": null,
    "capturePathIndexNotExactUIInteger": null,
    "captureRawInputAddressesInvalidOrDuplicated": null,
    "captureFormBasisInvalid": null,
    "captureNativeMembersDuplicated": null,
    "captureActorInvalid": null,
    "onlyLocalCaptureCanDeviceUnassigned": null,
    "captureLibraryProvenanceInvalid": null,
    "frozenCaptureWireRequestBindingOrInputRevisionInvalid": null,
    "captureRecordMalformedOriginalBytesWerePreserved": null,
    "captureRecordNotExactClosedCanonicalEncoding": null,
    "captureVersionNamespaceOrRevisionInvalid": null,
    "captureParentBelongsToAnotherLibrary": null,
    "captureApprovedSlotInvalid": null,
    "captureSchemaBelongsToAnotherLibrary": null,
    "captureTargetAndOriginalScopeDiffer": null,
    "unassignedCaptureCannotHaveSubmission": null,
    "frozenRequestDoesNotNameOriginalCaptureTarget": null,
    "frozenCaptureWireOrOriginalIdentityInvalid": null,
    "frozenCaptureWireContainsTrailingData": null,
    "invalidCaptureFilename": null,
    "captureHeaderOwnerDiffersFromNamespace": null,
    "captureScopeHeaderTruncated": null,
    "invalidCaptureScopeHeader": null,
    "captureScopeMustFirstField": null,
    "captureScopeObjectMissing": null,
    "captureScopeHeaderInvalid": null,
    "captureScopeMetadataHasUnknownOrNoncanonicalMembers": null,
    "captureScopeMustObject": null,
    "captureOwnerDiffers": null,
    "captureActorLibraryDiffers": null,
    "captureScopeChangedDuringRead": null,
    "invalidCaptureNamespaceMember": null,
    "captureNamespaceContainsUnsupportedMember": null,
    "captureOwnerNamespaceDiffers": null,
    "captureDurableReadbackDiffers": null,
    "invalidCaptureStagingMember": null,
    "invalidCaptureStagingName": null,
    "unrecognizedCaptureStagingMember": null,
    "hostedCaptureCreationRequiresQualifiedLibraryTarget": null,
    "captureIDAlreadyExists": null,
    "captureMutationIdBelongsToDifferentInput": null,
    "captureChangedInAnotherWriterOldAndNewInputMustRetained": null,
    "pendingCaptureTargetImmutable": null,
    "useSeparateCaptureDraftForAnotherLibrary": null,
    "trustedCaptureLibraryDiffers": null,
    "captureParentNeedsAdmittedStableIdentity": null,
    "captureAlreadyHasPendingInputOrFrozenRevisionDiffers": null,
    "selectActualCaptureLibraryFirst": null,
    "captureNotBoundToLibrary": null,
    "originalCaptureLibraryWasReplacedOrMoved": null,
    "originalCaptureParentUnavailable": null,
    "originalCaptureParentContainerWasReplaced": null,
    "captureChangedBeforeCloseNoClosePermitWasIssued": null,
    "wireMemberDuplicate": null,
    "wireMembersExceeded": null,
    "wireOperationMismatch": null,
    "wireOperationMissing": null,
    "qualifiedLibraryOwnerRequired": null,
    "captureRawAuthorProofRevisionDiffers": null,
    "retiredCaptureProofIdentityOrRevisionDiffers": null,
    "captureRawInputAddressIsInvalid": null,
    "captureLiveRawInputAddressIsDuplicated": null,
    "captureRetiredRawIdentityIsDuplicated": null,
    "captureAuthorProvenanceIsInvalid": null,
    "captureAuthorInputAddressIsInvalid": null,
    "captureAuthorInputAddressIsDuplicated": null,
    "captureRetiredAuthorIdentityIsDuplicated": null,
    "captureTopLevelAuthorIdentityIsDuplicated": null,
    "captureAuthorProofRevisionDiffersFromRetainedInput": null,
    "captureMetadataPrefixIsTruncated": null,
    "captureVersionMustFollowScope": null,
    "captureVersionMustBeTheSecondField": null,
    "captureVersionMetadataIsInvalid": null,
    "captureVersionRequiresAnUnsignedInteger": null,
    "captureHasNoOriginalResultToDeliver": null,
    "captureResultDiffersFromItsOriginalPendingRequest": null,
    "originalCaptureRequestHasNoMatchingCanonicalPlan": null,
    "unassignedCaptureCannotDeliverALibraryResult": null,
    "captureHasNoOriginalLibraryTarget": null,
    "hostedResultDeliveryRequiresItsActorWrapper": null,
    "originalCaptureLibraryIsUnavailable": null,
    "originalCapturePlanIsUnavailable": null,
    "originalCaptureIsNotANodeTransaction": null,
    "originalCaptureResultBelongsToAnotherKindOrLibrary": null,
    "captureHasNoOriginalTarget": null,
    "captureOriginalSlotDiffers": null,
    "captureChangedBeforeOwnerInputPersistencePreserveBothInputs": null,
    "captureChangedBeforePrivateProposalCheckpointQueryTheOriginalMutationAnd": null,
    "originalFullInputMutationIdentityIsInvalid": null,
    "noOriginalCaptureAttempt": null,
    "captureOriginalOperationDiffers": null,
    "captureOriginalActorSlotIsUnavailable": null,
    "captureOriginalOperationIsStillUnknown": null,
    "captureOriginalOperationIsNotTerminal": null,
    "captureTargetIsUnavailable": null,
    "captureOperationIsNotANewNoteTransaction": null,
    "captureOriginalOperationBelongsToAnotherTargetOrKind": null,
    "captureOriginalFenceBelongsToAnotherRequest": null,
    "ownerOnlyRecoveryIsNotACompleteFormAcknowledgement": null
  },
  "error.core.compileDependencies": {
    "unknownNativeDependencyKind": null,
    "unknownNativeDependencyStatus": null,
    "nativeDependencyMustHaveOneBoundedProjectRelativePath": null,
    "nativeDependencyCannotContainEmptyOrDotPathComponents": null,
    "nativeDependencyMustStayInFrozenProject": null,
    "originalCompileCutUnavailable": null,
    "compileCutLacksOriginalDirectoryRoot": null,
    "useOriginalCompleteNativeCompileCut": null,
    "originalCompileCutBelongsToAnotherLibrary": null,
    "originalAdmittedCutExpired": null,
    "tooManyActualNativeDependencyObservations": null,
    "originalCompileInputBasisExpired": null,
    "originalCompileInputEscapedRoot": null,
    "competingOriginalBasesDescribeSameCompileInput": null,
    "actualInputCannotAlsoProducerOwnedVirtualFile": null,
    "producerOwnedVirtualInputCollidesWithOriginalAuthorObject": null,
    "loadedNativeInputWasAbsentFromOriginalCut": null,
    "loadedNativeInputHasNoOriginalCapturedBytes": null,
    "nativeDirectoryDependencyLacksParent": null,
    "originalDirectoryParentUnavailable": null,
    "originalCompileRootWasReplaced": null,
    "actualNativeDependencyChangedOriginalObjectBytesOrParent": null,
    "originalDirectoryInputWasReplacedOrReparented": null,
    "unavailableInputSOriginalParentWasReplaced": null,
    "actualNativeDependencyChangedDuringFinalReadDecision": null,
    "competingNativeDependencyVersions": null,
    "actualNativeDependenciesExceed64MiB": null,
    "nativeDependencyEscapedProject": null,
    "negativeInputHasNoOriginalDirectoryAnchor": null,
    "originalDirectoryEntryHasNoCompleteCapturedObject": null,
    "producerOwnedVirtualInputCollidesWithOriginalDirectory": null,
    "originallyUnavailableNativeInputSlotNowOccupied": null
  },
  "error.core.desktopPreferences": {
    "desktopPreferencesBelongToAnotherRetainedDeviceIdentity": null,
    "desktopPreferenceRevisionExhausted": null,
    "desktopPreferenceReadbackDiffersRetainOriginalMutation": null,
    "desktopPreferenceByteBudgetExceeded": null,
    "invalidPreferenceDeviceUUID": null,
    "unsupportedDesktopPreferenceRecord": null
  },
  "error.core.deviceStateWindows": {
    "unexpectedTokenUserByteLength": null,
    "unexpectedWindowsSIDLength": null,
    "windowsSIDTextNotValidUTF16": null,
    "bindingByteBudgetExceeded": null,
    "unexpectedProtectedBindingLength": null
  },
  "error.core.directoryIdentity": {
    "tagDisplayNameMustContain1To256Characters": null,
    "typedNavigationReferenceRequired": null,
    "unsupportedNavigationReferenceKind": null,
    "navigationReferenceNeedsWorkspaceIdAndObjectID": null,
    "navigationReferenceIDsMustUUIDs": null,
    "originalNavigationReservationCannotQualifiedToAttemptAndLibrary": null,
    "copiedDirectoryMarkerMustHaveOneAdmittedOriginalObjectBinding": null,
    "directoryAdmissionRequiresOriginalCoreAllocation": null,
    "directoryMarkerHasNoParent": null,
    "directoryAllocationParentObjectOrMarkerDiffersFromOriginalProposal": null,
    "directoryIdentityAdmissionCreateOnly": null,
    "navigationTargetOutsideSelectedLibrary": null,
    "navigationReferenceBelongsToDifferentWorkspace": null,
    "originalNavigationPlanUnavailable": null,
    "originalDirectoryReservationUnavailable": null,
    "originalDirectoryReservationDiffers": null,
    "originalTagReservationUnavailable": null,
    "originalTagReservationDiffers": null,
    "originalTagReferenceUnavailable": null,
    "expectedOriginalNavigationOperation": null,
    "originalDirectoryAllocationMissing": null,
    "onlyExplicitlySelectedNonNodeContainerCanReceiveDirectoryIdentity": null,
    "originalDirectoryAllocationBelongsToAnotherProposalOrDirectoryObject": null,
    "admittedRegistryMissingRecoverOriginalObject": null,
    "readTagRegistryBeforePreparing": null,
    "tagRegistryBasisBelongsToAnotherRootOrRole": null,
    "registryRequiresOriginalAcceptedPhysicalBinding": null,
    "registryContainsUnadmittedTagIdOrReplacedRegistryObject": null,
    "notSelectedTagsRole": null,
    "frozenTagBytesDifferFromOriginalCapture": null,
    "originalTagsObjectMissing": null,
    "capturedTagsNotOriginalAcceptedRegistry": null,
    "capturedTagNotAdmitted": null,
    "importNeedsCompleteQualifiedTargetTagsObject": null,
    "importedForestExceeds5000Tags": null,
    "originalTagImportAllocationDiffers": null,
    "tagChangesRequireTheirOriginalBasis": null,
    "originalTagPlanUnavailable": null,
    "originalTagBeforeImageDiffers": null,
    "recoveredTagsLackTheirOriginalBinding": null,
    "tagBeforeBytesDiffer": null,
    "tagDeletionNotSupported": null,
    "tagCreationNeedsOriginalCoreAllocation": null,
    "newTagsDifferFromOriginalAllocation": null,
    "onePlanCannotInstallTagsRoleTwice": null,
    "tagAllocationBelongsToAnotherOriginalAuthorIntent": null,
    "firstAssignmentNeedsExactSavedNoteBasis": null,
    "originalSavedNoteChangedDuringAssignmentPreparation": null,
    "originalTagAllocationMissing": null,
    "tagRegistryAlreadyContains5000Entries": null,
    "tagAllocationBelongsToAnotherProposalOrRegistryBasis": null,
    "assignmentNeedsNote": null,
    "assignmentMustTargetOriginalAdmittedNote": null,
    "schemaNotUTF8": null,
    "firstAssignmentRequiresInstalledWritableTagsField": null,
    "existingTagInputInvalidOrUnavailablePreserveItBeforeAssigning": null,
    "renameRequiresTagRefInSelectedWorkspace": null,
    "selectedTagIdAbsentMatchingDisplayNamesNotReplacements": null,
    "parentRequiresAdmittedTagRefInExactRegistry": null,
    "moveRequiresTagRefInWorkspace": null,
    "exactTagUnavailable": null,
    "cancellationRequiresExactNavigationPlan": null,
    "inspectOriginalOperationInstallationMayHaveEffects": null,
    "originalNavigationPlanCannotQualified": null,
    "registryPhysicalIdentityUnadmitted": null,
    "tagHasNoCommittedBinding": {
      "tagId": "text"
    }
  },
  "error.core.draftRecovery": {
    "draftRecordExceedsByteBudget": null,
    "draftLibraryScopeDiffers": null,
    "draftObjectProvenanceDiffers": null,
    "sourcePositionHasNoCommittedDraftRelocationOriginalProposalUnchangedAndCurrentInputMustRemainInEditor": null,
    "draftLacksSupportedOriginalMetadataOriginalBytesRemainUnchanged": null,
    "draftInputProducerIsNotCanonical": null,
    "theActualSourceBasisChangedBeforeRecoveryContinuation": null,
    "theReviewedRecoveryRecordIsAbsent": null,
    "reviewTheCompleteCurrentRecoveryRecordAgain": null,
    "thisRecoveryRecordHasNoTransferableProducer": null,
    "thisSessionAlreadyAcknowledgedIndependentInput": null,
    "theOriginalInputProducerStillHasALiveCoreSession": null,
    "expectedSourceDigestIsNotCanonical": null,
    "theDocumentBaseChanged": null,
    "theCompleteDraftChangedDuringReadback": null,
    "thisInputProducerHasNoAcknowledgedDraft": null,
    "thePersistedDraftDoesNotContainThePreparedInput": null,
    "draftProducerDiffers": null,
    "draftOriginalInputScopeOrPhysicalIdentityDiffers": null,
    "draftMetadataChangedDuringItsQualifiedRead": null
  },
  "error.core.exchange": {
    "nativeResourceOrStyleCannotOccupyReservedDirectoryMarkerNameRetainOriginalPackageAndExplicitlyRenameResourceBeforeImporting": null,
    "nativeMemberOutsideSelectedLibrary": null,
    "nativeSelectionHasDuplicateMember": null,
    "missingAnnotationRecords": null,
    "onlyOriginalNativeImportMayAllocatePortableTagIdentities": null,
    "tagImportLacksOriginalRegistryBasis": null,
    "packageSPermanentSchemaIDsShapesDifferExplicitSchemaMappingRequiredBeforeImportingAuthorSources": null,
    "packageDoesNotRetainExactSchemaRevisionBoundBySavedQueryExportActualBasisBeforeImporting": null,
    "targetSchemaRequiresExplicitOriginalCoreAcceptanceBeforeImportingSavedQueries": null,
    "manifestIdentityDoesNotMatchExactNativeRootMetadata": null,
    "nativePackageHasDuplicateAnnotationIdentities": null,
    "unsupportedNativeResourceManifest": null,
    "nativeNodeResourceRegistrationExceedsCurrent64ResourceBound": null,
    "resourceManifestDoesNotBelongToExactCanonicalSource": null,
    "missingNativeResourceIdentity": null,
    "missingNativeResourcePath": null,
    "nativeManifestOmitsRegisteredResource": null,
    "registeredNativeResourceBindingInconsistent": null,
    "everyNativeResourceMustHaveOneExactOwnedManifestRegistration": null,
    "reviewNativeImportLossesAndExplicitlyChooseAllowLosses": null,
    "nativeTargetEscapedNewTree": null,
    "nativeOutputsPlusRetainedOriginalExceedCoreOperationBudget": null,
    "previouslyCommittedLibraryRulesMissing": null,
    "admittedNodeHasNoUniqueCurrentPhysicalMember": null,
    "admittedNodeLacksExactOriginalPlacement": null,
    "admittedLiveMemberChangedDuringCapture": null,
    "atMost64RegisteredResourcesPerOwner": null,
    "resourceInsideOmittedInternalSubtree": null,
    "resourceLacksExactPhysicalAdmission": null,
    "nativeExportWitnessBelongsToAnotherRoot": null,
    "competingAdmittedNodeIdentities": null,
    "nativeExportExceeds5000AdmittedNodes": null,
    "nativeExportMembershipEnumerationIncomplete": null,
    "nativeMembershipIncludesReparseOfflineOrPlaceholderObject": null,
    "nativeExportNamespaceExceeds5000Members": null,
    "nativeInputDiffersFromOriginalNamespaceObservation": null,
    "trashMemberOutsideRoot": null,
    "trashTreeNotInCapturedMembership": null,
    "trashMemberHasNoOriginalPhysicalTreePlacement": null,
    "nativeExportParentRootObjectChanged": null,
    "nativeExportOmittedSubtreeObjectChanged": null,
    "nativeExportInputParentChanged": null,
    "nativeExportInputObjectOrBytesChanged": null,
    "nativeExportAbsentInputBecamePresent": null,
    "nativeExportWorkspaceOrAdmittedMembershipChanged": null,
    "nativeResourceAdmissionChanged": null,
    "nativeExportObservedMembershipChanged": null,
    "nativeExportObservedFileIdentityOrMetadataChanged": null,
    "nativeMemberOutsideRoot": null,
    "nativeExportSelectedRetainedInputsExceed5000FilesOr64MiB": null,
    "nativeExportNamespaceMetadataExceeds64MiB": null,
    "nativeExportSelectedInputExceedsRetainedByteBudget": null,
    "enabledStyleHasNoExactResourceInWorkspace": null,
    "unsupportedStyleEntryFunction": null,
    "selectedStyleNotAdmittedLiveStyleResource": null
  },
  "error.core.exportRead": {
    "openDocumentFirst": null,
    "sourceOutsideSelectedDependencyRoot": null,
    "exportDependencyScopeExceeds5000Entries": null,
    "exportDependenciesCannotTraverseReparsePoints": null,
    "exportInputTooLarge": null,
    "exportDependencyScopeExceeds64MiBChooseNarrowerRoot": null,
    "exportInputMembershipChanged": null,
    "exportDependencyChangedDuringCapture": null,
    "exportDependencyEscapedRoot": null
  },
  "error.core.history": {
    "openNoteAgain": null,
    "sourceHasNoAdmittedStableNoteIdentity": null,
    "currentNoteObjectOrDeclarationNeedsIdentityRecoveryHistoryWasNotJoinedByName": null,
    "originalLibraryAdmissionUnavailable": null,
    "noteOutsideAdmittedLibrary": null,
    "sourceNotAtCanonicalLivePlacement": null,
    "noCommittedApplicationPlacementProvesExactObject": null,
    "originalPlacementOrderingUnavailable": null,
    "originalCommitWitnessInvalid": null,
    "retainedPlanChanged": null,
    "exactCommittedRevisionWitnessMissing": null,
    "exactRetainedSourceOrIntegrityWitnessInvalid": null,
    "committedAdmissionPlanChanged": null,
    "exactCurrentSavedOperationEvidenceUnavailable": null,
    "selectedRetainedVersionDoesNotBelongToNoteLatestWasNotSubstituted": null,
    "currentFileExternalObservationOrExactSavedWitnessMissingReopenAndExplicitlyAcceptItBeforeComparingToCurrentSavedContent": null,
    "protectedDraftBrowsingExceeds128RecordsOr16MiB": null,
    "operationNotHistoryRestore": null,
    "explicitlySelectedRestoreOwnerDiffers": null,
    "originalCommittedRestorePlanUnavailableOrChanged": null,
    "originalSaveReceiptMissing": null,
    "currentRestoreOwnerUnavailableOrNoLongerQualified": null,
    "restoredNoteObjectWasReplaced": null,
    "originalRestoreInputImmutableOperationIdBelongsToDifferentRequest": null,
    "originalRestoreMayHaveEffectsInspectOperationAndDoNotCreateAnotherSave": null,
    "chooseRetainOrNoneExplicitly": null,
    "sessionAndConfiguredOwnerPathDiffer": null,
    "restoreNoteFromTrashBeforeReplacingContentWithHistoricalVersion": null,
    "unsavedDraftExistsExplicitlyRetainItBeforeRestoring": null,
    "retainedSaveDifferentScope": null,
    "protectedDraftReadBudgetExceeded": null,
    "restoreDifferentOwner": null,
    "protectedDraftDifferentOwnerOrScope": null,
    "protectedDraftMetadataChangedDuringItsQualifiedRead": null,
    "originalRestoreExceeds128ProtectedDraftRecords": null,
    "originalRestorePhysicalOwnerIsMissing": null,
    "originalProtectedDraftIsMissing": null,
    "protectedDraftByteCountOverflow": null,
    "originalProtectedDraftsExceed16MiB": null
  },
  "error.core.hosted": {
    "installedSchemaWitnessUnavailable": null,
    "nonNestedAuthenticatedActorScopeRequired": null,
    "openSourceInCurrentActorSession": null,
    "policyExceeds2MiB": null,
    "authenticatedActorRequired": null,
    "operationBelongsToFeatureOrDefinitionProposal": null,
    "operationBelongsToDifferentActor": null,
    "scopedSourceSaveReferencesDifferentOperationKind": null,
    "operationResourceOrActorDiffers": null,
    "missingSettledRecord": null,
    "originalActorSaveDiffers": null,
    "originalRequestWasDurablyCancelledUseExplicitlyNewProposal": null,
    "operationAlreadyNamesDifferentProposal": null,
    "definitionOwnerLibraryRequired": null,
    "originalOperationRecordMissing": null,
    "operationFieldOrResourceDiffers": null,
    "missingOriginalOperation": null,
    "originalFieldIntentDiffers": null,
    "invalidFieldIntent": null,
    "missingOriginalFieldOperation": null,
    "missingSettledFieldOperation": null,
    "atMost64ExplicitInputs": null,
    "explicitInputsMustRelativeChildPaths": null,
    "hostedSnapshotExceeds32MiB": null,
    "actorRecordHasNoSupportedOriginalMetadataOriginalBytesRemainUnchanged": null,
    "invalidOriginalActorMetadata": null,
    "theOriginalOperationResourceDiffers": null,
    "theOriginalUnboundInputDoesNotBelongToTheTrustedActor": null,
    "actorRecordMetadataChangedDuringItsQualifiedRead": null
  },
  "error.core.hostedBackup": {
    "ownerBackupRecordExceedsBudget": null,
    "ownerBackupRequiresTrustedAdmittedLibraryScope": null,
    "unknownOriginalBackupState": null,
    "originalBackupNotCommitted": null,
    "exactOriginalBackupNotPrepared": null,
    "originalBackupArtifactExceedsBudget": null,
    "originalBackupMembersExceedTheirBudget": null
  },
  "error.core.hostedContentImport": {
    "contentImportRequiresNativeOrBibliographyProducer": null,
    "originalImportBirthEvidenceUnavailable": null,
    "importMemberMetadataExceedsBudget": null,
    "importSlotOutsideConfiguredRoot": null,
    "importSlotMembersExceedTheirBudget": null,
    "unrelatedObjectOccupiesFutureImportSlot": null,
    "memberHasNoOriginalCommittedHostedImportProducer": null
  },
  "error.core.hostedDefinition": {
    "originalDefinitionActorOwnerOrIntentDiffers": null,
    "boundedResourceIdentityRequired": null,
    "lowercaseSHA256AuthorIntentFingerprintRequired": null,
    "definitionRecordExceedsByteBudget": null,
    "atMost32DefinitionReservationsPerSourceSave": null,
    "canonicalProposalUUIDRequired": null,
    "definitionsRequireAdmittedCanonicalOwnerSource": null,
    "initialDefinitionSchemaRoleOrLanguageDiffers": null,
    "atMost128PendingDefinitionReservationsPerOwner": null,
    "exactDraftPatchLacksQualifiedOwnerKeyBinding": null,
    "definitionProposalExceedsDurableBudget": null,
    "definitionEnumerationExceeds64MiB": null,
    "pendingDefinitionEnumerationExceeds128Entries": null,
    "originalDefinitionReservationUnavailable": null,
    "definitionReservationWasDurablyCancelled": null,
    "originalDefinitionSaveRequiresRecovery": null,
    "qualifiedAfterimageMustRetainReservedDefinitionOwner": null,
    "reservedCarrierUnavailable": null,
    "firstAdmissionMustPreserveOriginalReservedSchemaBinding": null,
    "openSourceAgainBeforeExplicitlyNewSave": null,
    "originalDefinitionReservationWasCancelledBeforeSaving": null,
    "definitionAdmissionDiffersFromOriginalSourceSave": null,
    "originalOwnerAfterimageHasNoQualifiedReservedKey": null,
    "definitionAdmissionMetadataIsMissing": null,
    "invalidDefinitionAdmissionActor": null,
    "definitionAdmissionMetadataChangedDuringItsQualifiedRead": null,
    "definitionAdmissionReferencesAnotherPlanKind": null
  },
  "error.core.hostedFeature": {
    "hostedReviewedFeaturesRequireSupportedAuthorOrStructureIntent": null,
    "originalReviewedActorResourceOrIntentDiffers": null,
    "outputClaimExceedsDurableReadBudget": null,
    "canonicalUUIDRequired": null,
    "outputRequestRecordExceedsBudget": null,
    "reviewedActorRecordExceedsBudget": null,
    "unknownOriginalFeatureOperationState": null,
    "onlyStructuralIntentsBindDestinationSlot": null,
    "liveStructuralOutputRequiresIndependentlyApprovedDestinationSlot": null,
    "hostedCopyAndTemplateRequireExplicitlyAuthorizedCompleteTreeWitness": null,
    "treeWitnessBelongsOnlyToCopyOrTemplate": null,
    "transferSourceCapabilitiesBelongOnlyToCopyOrTemplate": null,
    "wordOptionsOriginalsAndConversionLossesExceedBoundedActorImportBudget": null,
    "importPreviewMustObject": null,
    "hostedReviewedFeaturesRequireOneOfSupportedTypedIntents": null,
    "hostedReviewExceedsExplicitParticipantOrByteBudget": null,
    "lossBearingPreviewMustObject": null,
    "missingOriginalFeatureOperation": null,
    "prepareOriginalReviewedOperationFirst": null,
    "commitExactOriginalReviewedPlan": null,
    "explicitlyAcceptOriginalImportLossesBeforeCommit": null,
    "missingSettledFeatureOperation": null
  },
  "error.core.hostedHistory": {
    "originalActorHistoryOperationOrOwnerDiffers": null,
    "serviceOwnedLowercaseSHA256IntentFingerprintRequired": null,
    "boundedConfiguredResourceRequired": null,
    "canonicalHistoryOperationUUIDRequired": null,
    "retainedHistoryRequestExceeds16MiB": null,
    "originalHistoryOperationUnavailable": null,
    "configuredObjectDiffersFromOriginalRestoreOwner": null,
    "originalRestoreHasNoSourceSavePlan": null,
    "originalRestoreNotCommitted": null,
    "historyRequestExceedsDurableBudget": null
  },
  "error.core.hostedLibrary": {
    "actorLibraryHeaderExceedsBudget": null,
    "truncatedActorMetadata": null,
    "invalidActorMetadataHeader": null,
    "invalidActorMetadataSeparator": null,
    "invalidScopedActorMetadata": null,
    "actorLibraryMetadataExceedsBudget": null,
    "invalidOriginalActorLibraryBinding": null,
    "actorRecordOutsidePrivateScope": null,
    "invalidActorNamespace": null,
    "unknownActorRecordNamespace": null,
    "invalidOriginalOperationFilename": null,
    "outputClaimExceedsReadBudget": null,
    "outputScopeDiffersFromHeader": null,
    "originalActorRecordCategoriesOrScopeDiffer": null,
    "originalActorPlanBelongsToAnotherLibrary": null,
    "legacyActorRecordHasNoOriginalPlan": null,
    "legacyOriginalPlanDoesNotProveLibrary": null,
    "actorNamespaceHashDiffersFromOriginalRecord": null,
    "actorScopesCannotNested": null,
    "existingLibraryControlsNotQualified": null,
    "trustedActorLibraryDiffers": null,
    "originalActorLibraryDiffers": null,
    "actorOperationExceedsDurableReadBudget": null,
    "incompletePrivateMetadataPrefix": null,
    "invalidPrivateMetadataSeparator": null,
    "privateRecordLacksTheRequiredOrderedOriginalMetadataOriginalBytesRemain": null,
    "invalidPrivateMetadataValue": null,
    "privateMetadataValueExceedsItsBudget": null,
    "qualifiedPrivateRecordExceedsItsBodyBudget": null,
    "actorProducerMetadataDiffers": null
  },
  "error.core.hostedNavigation": {
    "navigationRequiresBoundedTypedInputAndAuthorPreview": null,
    "missingOriginalNavigationOperation": null
  },
  "error.core.hostedStructure": {
    "structuralSlotProducerAmbiguous": null,
    "slotHasNoExactCommittedStructuralProducer": null,
    "selectedTreeOutsidePhysicalRoot": null,
    "treeCapabilityExceeds5000Members": null,
    "selectedOwnerChangedDuringTreeCapture": null,
    "treeCapabilityBelongsToAnotherRoot": null,
    "authorizedTreeMemberDisappeared": null,
    "authorizedTreeMemberChanged": null,
    "authorizedTreeMembershipChanged": null,
    "competingCapturedCanonicalVersions": null,
    "capturedCanonicalSourceNotPhysicallyAdmitted": null,
    "capturedSourceDeclarationOrIdentityAmbiguous": null,
    "capturedSourceLacksExactCommittedPlacement": null,
    "capturedSourceBelongsOutsideRoot": null,
    "originalProducerBirthEvidenceUnavailable": null,
    "originalFeatureNotStructuralProducer": null,
    "originalStructuralOperationNotCommitted": null,
    "currentOwnerNotOriginalPhysicalReceiptObject": null
  },
  "error.core.inventory": {
    "targetOutsideSelectedLibrary": null,
    "rulesFileCannotCompletelyInterpretedCreateUnavailable": null,
    "nodeCreationNotPermittedInsideIgnoredOrExplicitlyUnmanagedBoundaries": null,
    "sourceOutsideLibrary": null,
    "subtreeContainsIgnoredOrExplicitlyUnmanagedBoundary": null
  },
  "error.core.journal": {
    "resolutionMetadataExceedsBoundedBudget": null,
    "originalResolutionMetadataInvalidPreserveItWithoutRetryingOperation": null,
    "resolutionIdentityActionOrRequestBindingInvalid": null,
    "journalPlanFilenameAndOriginalIdentityDiffer": null,
    "cancellationPlanUnsupported": null,
    "originalOperationWasCancelledBeforePreparation": null,
    "commitSequenceExhausted": null,
    "unregisteredAttemptCannotCarryAuthorRecoveryDecision": null,
    "unregisteredAttemptFenceCannotAlsoOwnAuthorPlan": null,
    "invalidJournalLeaf": null,
    "journalAliasOrPartialEvidenceRetained": null,
    "unregisteredAttemptHasInstallationOrUnknownRetainedEvidence": null,
    "unboundReservationPreservedForInspection": null,
    "reservationExceedsBoundedRetainedBudget": null,
    "reservationLibraryHeaderDiffers": null,
    "oneAttemptHasCompetingOriginalLibraryScopes": null,
    "journalFilenameInvalid": null,
    "onlyAttemptCancellationCanTerminateUnregisteredOperation": null,
    "fileObjectHasUnresolvedOperationPathAliasesDoNotBypassRecovery": null,
    "operationIdAlreadyBelongsToDifferentInput": null,
    "originalOperationRemainsRetainedInspectItRatherThanExecutingAgain": null,
    "noRetainedOperationHasID": null,
    "mVPOnlySupportsExplicitlyKeepingCurrentFilesMergeOrSaveRecoveredTextToNewFile": null,
    "originalCommitEvidenceInvalid": null
  },
  "error.core.libraryCreation": {
    "rootPresetExceedsInputBudget": null,
    "unknownOrRepeatedRootQuerySelection": null,
    "cancelledAttemptBelongsToDifferentInput": null,
    "originalCreationAttemptDurablyCancelled": null,
    "originalCreationWasDurablyCanceledOrRetainedWithoutActivation": null,
    "inspectAndResolveOriginalCreationPlanNoSecondPlanWasCreated": null,
    "originalLibraryObjectOrConfigurationUnavailableNoRecreationWasAttempted": null,
    "libraryCreationRequiresAbsentDirectory": null,
    "creationRequestPathExceedsRetainedInputBudget": null,
    "rootNeedsCanonicalNoteFilename": null,
    "initialNativeStyleNeedsValidSyntaxAndOneUnambiguousLibraryStyleEntry": null,
    "creationTransactionMissing": null,
    "creationRequiresOriginalCreateOnlyTree": null,
    "creationPlanBindingDiffers": null,
    "originalCreationMembersUnavailableOrChangedNoParticipantWasWritten": null,
    "createdDirectoryLacksOriginalMember": null,
    "createdFileLacksOriginalMember": null,
    "unexpectedCreationOutput": null,
    "creationAfterimageChangedBeforeDecision": null
  },
  "error.core.localOperation": {
    "reservationHasNoOriginalCommittedLibraryIdentity": null,
    "unknownPrePlanEvidenceCannotProveAbsenceOfAuthorEffects": null,
    "originalAttemptDurablyTerminatedNoEffectsWereRetried": null,
    "originalOperationNotFileSave": null,
    "committedFileSaveHasNoOriginalReceipt": null,
    "noCommittedOriginalFileSave": null,
    "originalLibraryAdmissionUnavailable": null,
    "originalSavedOwnerHasNoCurrentAdmittedLocation": null,
    "currentSavedOwnerDifferentPhysicalObject": null,
    "savedPathNowNamesAnotherPhysicalObject": null,
    "noOriginalTransactionRootRetained": null
  },
  "error.core.operations": {
    "competingReadWitnessesForOneDependency": null,
    "selectExactLiveCanonicalNodeSource": null,
    "selectedObjectHasNoCommittedNodeAdmission": null,
    "currentDeclarationWorkspaceAndObjectAdmissionDiffer": null,
    "openedAndConfiguredOwnerPathsDiffer": null,
    "originalOpenedNodeAdmissionUnavailable": null,
    "currentObjectDiffersFromOriginalOpenedOwner": null,
    "originalSourceReservationCannotQualifiedToAttemptAndOwner": null,
    "operationNotOriginalSourceSave": null,
    "originalLifecycleMembershipNoLongerHasExactCapturedPhysicalObjects": null,
    "originalStrongOperationSAdmittedMembershipChangedNoReplayOrBarrierRelease": null,
    "recoveryNeedsOriginalTransaction": null,
    "recoveryMemberStampMissing": null,
    "birthMemberMissing": null,
    "proposedNewNodeNotOriginalMaterializedObject": null,
    "retainedBirthBindingDisagreesWithOriginalMaterializedObjects": null,
    "freshResourceMemberMissing": null,
    "resourceNotOriginalMaterializedObject": null,
    "resourceOwnerMissing": null,
    "retainedResourceBindingsDiffer": null,
    "materializedObjectRecordPathMismatch": null,
    "noFrozenOperationHasID": null,
    "noOriginalOperationHasID": null,
    "iDBelongsToLegacyOperation": null,
    "definitionsRequireCanonicalNodeSource": null,
    "definitionReservationAlreadyBelongsToDifferentSourceBasis": null,
    "missingOwner": null,
    "notCanonicalOwner": null,
    "ownerNotAdmitted": null,
    "ambiguousDefinitionReservation": null,
    "currentOwnerMissingDuplicatedOrUnqualified": null,
    "configuredOwnerHasNoParent": null,
    "exactConfiguredOwnerNotCurrentlyAdmitted": null,
    "noCommittedRetainedExactSourceRevisionHasIDLatestWasNotSubstituted": null,
    "noRetainedExactConfigRevisionHasID": null,
    "noDecisionWitnessForRevision": null,
    "retainedExactBytesUnavailable": null,
    "missingNodeParent": null,
    "retainedCanonicalSourceMissing": null,
    "retainedSourceHasNoOriginalAdmission": null,
    "missingOriginalSourceWitness": null,
    "retainedSourceChangedDuringCapture": null,
    "unsupportedResourceManifestVersion": null,
    "missingResourcesArray": null,
    "atMost64RegisteredResourcesPerSnapshot": null,
    "missingResourceID": null,
    "duplicateResourceID": null,
    "missingResourcePath": null,
    "resourceManifestChangedWhilePreparingExactCut": null,
    "registeredResourceFileAbsent": null,
    "operationIdBelongsToDifferentImportRequest": null,
    "missingResourceOwner": null,
    "existingLibraryControlsIncompleteOrLackTheirOriginalPrivateJournal": null,
    "snapshotBelongsOutsideLibrary": null,
    "originalSnapshotUnavailable": null,
    "atMost2048OriginalReadWitnessesPerBatch": null,
    "guardedDefinitionDependencyMustExist": null,
    "guardedReadDependenciesExceedTheirByteBudget": null,
    "mergedReadDependenciesExceed64FilesOr64MiB": null,
    "writerBelongsOutsideLibrary": null,
    "atMost2048OriginalReadWitnesses": null,
    "readWitnessBelongsOutsideLibrary": null,
    "guardedReadDependenciesExceed64MiB": null,
    "atMost64UniqueGuardedReadDependencies": null,
    "guardedWriterSOriginalParentChanged": null,
    "guardedReadDependencyChangedAfterValidation": null,
    "styleBasisUnavailable": null,
    "styleBasisBelongsToDifferentLibrary": null,
    "styleEnvironmentChangedAfterItWasFrozen": null,
    "originalStyleBasisUnavailable": null,
    "styleProfileSupportsExactLibraryStyleEntryFunctionOnly": null,
    "defaultStyleReferenceBelongsToDifferentWorkspace": null,
    "styleResourceBindingMissing": null,
    "selectedResourceNotBoundToExactStyleModule": null,
    "selectedModuleUnavailable": null,
    "styleOwnerSourceMissing": null,
    "styleOwnerSourceUnadmitted": null,
    "styleOwnerDeclarationDamaged": null,
    "selectedStyleResourceObjectHasNoCommittedCoreBirthBinding": null,
    "onlyCanonicalManagedSourceHasSourceRevision": null,
    "revisionReservationBelongsToDifferentSourceBasis": null,
    "readExactCoreSnapshotBeforePreparingUpdates": null,
    "snapshotObjectBytesOrParentChangedAfterReview": null,
    "previouslyCommittedRulesMissingNoDefaultOrImplicitReinstallationAvailable": null,
    "operationIdBelongsToDifferentConfigInput": null,
    "snapshotPathsMustUniqueAndInsideLibrary": null,
    "selectedSnapshotExceeds64MiBNoPartialSnapshotPublished": null,
    "committedTrashDirectoryWasReplaced": null,
    "admittedTrashScopeExceedsOriginalTransactionBudget": null,
    "admittedSetExceeds5000Nodes": null,
    "originalAdmittedCutExpired": null,
    "tagStructureDoesNotBelongToOriginalAdmittedCut": null,
    "chooseLiveOrTrashAdmittedScope": null,
    "compileInputChangedWhileAcquiringSharedCut": null,
    "selectedSourceBasisExpired": null,
    "selectedAdmittedSourceSchemaChangedBeforeCompileCut": null,
    "negativeSchemaBasisChanged": null,
    "compileInputMembershipChanged": null,
    "enabledDefaultStyleHasNoExactResourceSelector": null,
    "styleBelongsToAnotherWorkspace": null,
    "unsupportedExplicitStyleEntryFunction": null,
    "selectedStyleModuleUnavailable": null,
    "selectedStyleBindingUnavailable": null,
    "selectedStyleResourceBindingAmbiguous": null,
    "selectedStyleOwnerUnavailable": null,
    "selectedStyleNotAdmittedResourceObject": null,
    "selectedStyleOutsideSelectedLibrary": null,
    "compileInputOutsideSelectedLibrary": null,
    "operationIdBelongsToDifferentCanonicalAuthorIntent": null,
    "readFreshAdmittedSetSnapshotBeforePreparing": null,
    "strongActionRequiresCompleteAdmittedSetCut": null,
    "trashReadCutCannotAuthorizeNewGenericAuthorOperation": null,
    "operationIdBelongsToDifferentInput": null,
    "dependencyBasisUnavailable": null,
    "dependencyBelongsToAnotherLibrary": null,
    "admittedSetMembershipChangedBeforePlanning": null,
    "frozenCutBasisUnavailable": null,
    "libraryCreationRequiresDedicatedCreateOnlyPlanner": null,
    "replicaIntentsRequireTheirDedicatedGuardedPlanner": null,
    "nodeHasNoParent": null,
    "boundedUpdateRequiresBetween1And64Files": null,
    "oneOperationCannotWriteSamePathTwice": null,
    "fileExceeds64MiB": null,
    "exactCurrentBytesDifferFromSuppliedBase": null,
    "updatesRequireExactCoreSnapshotBaseIdIncludingCreateOnlyTargets": null,
    "copySourceDiffersFromOriginalAuthorizedTree": null,
    "transferSourcesRequireOriginalPresentBytes": null,
    "templateSourceHasNoNodeParent": null,
    "templatesRequireExactAdmittedCanonicalSource": null,
    "templateSourceDiffersFromOriginalAuthorizedTree": null,
    "templateOwnerUnadmitted": null,
    "backupDestinationMustOutsideLibraryAndPrivateDataDirectory": null,
    "completeBackupIncludingManifestAndDirectoriesExceeds64MiBOr5000Members": null,
    "originalBackupOutsideCompleteBoundedZIPDeliveryProfile": null,
    "readStyleAgainBeforePreparing": null,
    "styleBasisBelongsToAnotherLibrary": null,
    "styleModuleManifestOrSettingsChangedAfterReview": null,
    "workspaceSettingsMustObject": null,
    "unknownDefaultStyleSelectorCannotOverwritten": null,
    "resourceExceeds64MiB": null,
    "selectCanonicalAdmittedNodeSource": null,
    "resourceCannotReplaceNodeControlFile": null,
    "ownedResourceManifestExceeds2MiB": null,
    "resourceImportCreateOnly": null,
    "unsupportedResourceManifest": null,
    "atMost64RegisteredResourceDescriptors": null,
    "manifestAlreadyHasPath": null,
    "compoundMustOriginateFromOriginalSyncPlanner": null,
    "competingFrozenVersionsOrLocatorsForOnePhysicalDependency": null,
    "onePhysicalWriterHasMultipleDistinctRequestedSpellings": null,
    "prepareOperationFirst": null,
    "executeExactReviewedFrozenPlanID": null,
    "originalOperationMayHaveEffectsInspectItAndDoNotExecuteAgain": null,
    "anotherReplicaOfWorkspaceWasCommittedInPrivateState": null,
    "admittedSetMembershipChangedAfterReviewedStrongPlan": null,
    "admittedTrashMembershipChangedAfterReviewedOriginalPlan": null,
    "frozenWriteParentWasReplaced": null,
    "absentDependencySOriginalParentWasReplaced": null,
    "originalAbsentSourceConfigDependencyNowExists": null,
    "frozenSourceObjectOrBytesChangedPrepareNewOperation": null,
    "frozenDirectoryMembershipChangedOrBecameIncomplete": null,
    "relocationPrerequisiteChangedAfterReview": null,
    "originalRelocationClosureChanged": null,
    "trashParentClosureChanged": null,
    "sourceDirectoryOrTargetParentWasReplaced": null,
    "missingCanonicalPreimage": null,
    "canonicalSourceChangedAfterPreview": null,
    "nonUTF8TargetName": null,
    "canonicalObjectBindingChangedDuringRename": null,
    "missingCompoundParticipant": null,
    "compoundAfterimageVerificationFailed": null,
    "existingTreeCreationRequiresOriginalSyncWorkspace": null,
    "missingPlannedParentDirectory": null,
    "plannedFileEscapedTarget": null,
    "missingPlannedFileParent": null,
    "freshResourceLacksReviewedOwner": null,
    "missingConfigPreimage": null,
    "libraryNeedsOriginalCommittedPrivateIdentityJournal": null,
    "targetOutsideLiveManagedLibrary": null,
    "nodeOutsideLibrary": null,
    "canonicalSourceMissing": null,
    "sourceObjectHasNoCommittedAdmission": null,
    "canonicalSourceDeclarationAndAdmissionDiffer": null,
    "noCommittedRecordBindsTrashDirectory": null,
    "originalAdmittedNodeObjectWasReplaced": null,
    "nodeDeclarationOrWorkspaceChanged": null,
    "originalCommittedTrashDirectoryWasReplaced": null,
    "canonicalObjectChangedDuringPlanning": null,
    "placementMemberEvidenceExceedsBoundedOperationBudget": null,
    "updatesRequireLiveFilesInsideLibrary": null,
    "sourceUpdateMustPreserveAdmittedNodeID": null,
    "resourceUpdatesRequireExistingOwnedResourceManifest": null,
    "fileNotRegisteredAsNodeOwnedResource": null,
    "dependencyResourceMissing": null,
    "updateFilesMayOnlyFreezeUnchangedAdmittedResourceDependency": null,
    "copyRequiresCompleteBoundedInventoryObservation": null,
    "copySubtreeHasUnadmittedDuplicateOrDamagedNode": null,
    "originalAuthorizedTransferSourceAbsent": null,
    "linkTargetDisappeared": null,
    "authoredDefinitionKeyHasNoCommittedCoreAllocationFact": null,
    "resourceManifestNotInsideCopiedAdmittedNode": null,
    "unsupportedResourceManifestFormat": null,
    "copySnapshotOmitsRegisteredResource": null,
    "manifestUUIDAloneDoesNotEstablishResourceIdentity": null,
    "duplicateResourceIDsInCopySnapshot": null,
    "duplicateAnnotationIDsInCopySnapshot": null,
    "invalidPreservedSourceURL": null,
    "resourcesRequireCanonicalRelativeFilePath": null,
    "canonicalNodeSourceCannotRegisteredAsResource": null,
    "cannotFormCanonicalLocalFileURL": null,
    "copyMemberEscapedSelectedSource": null,
    "sameHandleBlobReadbackDiffersOriginalOperationRetained": null,
    "nodeNameMustUTF8": null,
    "destinationNotOriginalMovingParticipant": null,
    "createOnlyTargetOccupiedNoOverwriteAllowed": null,
    "directoryOutsideRelocation": null,
    "newlyCreatedRelocationParticipantMissing": null,
    "movedDirectoryMembershipOrIdentityDiffersFromFrozenTree": null,
    "placementOnlyMemberObjectOrParentChangedSourceBytesNotMovePrecondition": null,
    "renamedCanonicalFilenameAlreadyOccupied": null,
    "incomingCreatedParticipantAlreadyOccupied": null,
    "fileOutsideRelocation": null,
    "movedFileNoLongerMatchesFrozenIdentityAndBytes": null,
    "snapshotExceeds5000DirectoriesNoPartialSuccess": null,
    "directoryExceedsSnapshotEntryBudget": null,
    "snapshotMemberReparseOfflineOrCloudPlaceholder": null,
    "capturedAndQueuedSnapshotDirectoriesExceed5000": null,
    "snapshotFileDisappeared": null,
    "snapshotExceeds64MiBOr5000FilesNoPartialSuccess": null,
    "exactMetadataCallUnavailable": null,
    "exactMetadataDictionaryUnavailable": null,
    "exactDictionarySpanUnavailable": null,
    "newMetadataIdDidNotReparse": null,
    "computedTemplateIdentityCannotRewrittenSafely": null,
    "rewrittenDeclarationNotOneExactNewIdentity": null,
    "unknownOrAmbiguousTemplateIdentityPreservedAndCannotInitialized": null,
    "compoundRequiresBoundedIndependentOriginalPlacements": null,
    "compoundFileAndDirectoryShareFinalNamespaceSlot": null,
    "createOnlyDirectoryOverlapsOriginalFinalNamespaceSlot": null,
    "compoundFinalNamespaceSlotsCollideOrFileUsedAsDirectory": null,
    "createdTargetParentNotInOriginalPlan": null,
    "createdDirectoryMembershipExceedsBoundedProof": null,
    "createdDirectoryHasUnplannedMember": null,
    "canonicalNamespaceNotOriginalBeforeIntermediateState": null,
    "originalMovingRootMissingReplacedOrOtherLocationOccupied": null,
    "originalCompoundDirectoryIdentityOrCapturedMemberChanged": null,
    "originalParkingParentEvidenceMissing": null,
    "compoundOriginalDirectoryOrParentIdentityChanged": null,
    "originalParkingParentWasReplaced": null,
    "retiredMemberAttributesChanged": null,
    "compoundMemberNoLongerHasOriginalStampAndBytes": null,
    "placementMemberLacksSameOriginalCapturedFile": null,
    "compoundOriginalPlacementMemberOrParentChanged": null,
    "originalFinalParentChangedBeforePlacement": null,
    "originalFinalDirectoryNameInvalid": null,
    "finalSourceCanonicalInputMissing": null,
    "compoundCanonicalBeforeImageMissing": null,
    "originalCanonicalInputChangedBeforeNamespaceStep": null,
    "renamedCanonicalFilenameOccupied": null,
    "compoundCreateOnlyParticipantOccupied": null,
    "originalCompoundTransactionMissing": null,
    "originalUnfinishedWriterOverlapsCompoundNamespaceInspectRetainedOperationBeforeAnyEffect": null,
    "createdDirectoryNotOriginalMaterializedObject": null,
    "originalCreatedDirectoryDisappeared": null,
    "createdDirectoryChangedAcrossOriginalNamespaceStep": null,
    "compoundNamespaceTargetsOverlapUnderWindowsOrdinalNameComparison": null,
    "compoundExternalWriteParentChanged": null,
    "compoundAbsentDependencyParentChanged": null,
    "compoundExternalDependencyChanged": null,
    "createOnlyDirectoryOccupied": null,
    "retirementLacksOriginalGuardedFile": null,
    "compoundMappedParticipantMissing": null,
    "compoundAfterImageVerificationFailed": null,
    "createOnlyDirectoryLostExactOriginalMaterialization": null,
    "compoundFileNeitherOriginalBeforeNorExactAfterObject": null,
    "originalCompoundMemberParentChanged": null,
    "compoundPlacementMemberLacksOriginalPhysicalInput": null,
    "originalCreatedCompoundObjectDisappeared": null,
    "compoundCreateOnlyOutputNotOriginalMaterializedBeforeAfterObject": null,
    "originalCompoundNamespaceProofUnavailable": null,
    "compoundOriginalFileChangedDuringNamespaceContinuation": null,
    "originalNamespaceProofMissing": null,
    "originalNamespaceIncomplete": null,
    "originalRetiredFileProofMissing": null,
    "createOnlyOutputSOriginalPlacementIncomplete": null,
    "interruptedOriginalCompoundOperation": null,
    "compoundParkingMustCoverCompleteParticipantSet": null,
    "parkingNotOriginalOperationSFrozenSiblingSlot": null,
    "parkingOverlapsOriginalOrFinalParticipant": null,
    "parkingOverlapsOriginalReadOrContentSlot": null,
    "parkingOverlapsCreateOnlyDirectory": null,
    "originalMovingDirectoryMissing": null,
    "originalMovingDirectoryOccupiesAmbiguousSlots": null,
    "originalDirectoryOutsideOwnFrozenPositions": null,
    "originalCanonicalFileMissingOrReplaced": null,
    "originalCanonicalLeafOutsideExactFrozenPhase": null,
    "originalCompoundNamespaceSlotHasForeignDirectory": null,
    "preservationDirectoryLacksOriginalAncestor": null,
    "compoundMetadataMembersExceed5000": null,
    "newlyAdmittedMemberChangedOriginalMovingTree": null,
    "extraCompanionReparseOfflineOrCloudPlaceholder": null,
    "retirementLacksOriginalCapturedFile": null,
    "retirementDiffersFromExactOriginalPlan": null,
    "tooManyRetiredMembers": null,
    "retiredMemberChangedOriginalIdentityMetadataOrBytes": null,
    "retiredMemberOriginalParentChanged": null,
    "retirementPreservationParentLacksOriginalMaterialization": null,
    "retiredMemberMissingOrOccupiesBothOriginalAndPreservationSlots": null,
    "retirementPreservationParentChanged": null,
    "originalRetiredMemberOutsideFrozenPreservationSlot": null,
    "useSafeDirectoryBasenameOutsideReservedLibraryControls": null,
    "workspaceRootCannotRelocated": null,
    "relocationRequiresOriginalAdmittedNonNodeDirectory": null,
    "directoryHasNoQualifiedReference": null,
    "admittedDirectoryMarkerMissing": null,
    "directoryIdentityBindingChanged": null,
    "targetDirectoryNeedsUTF8Basename": null,
    "admittedDirectoryChangedDuringPlanning": null,
    "originalDirectoryMarkerChangedDuringPlanning": null,
    "originalReservationLibraryIdentityDiffersFromBackup": null,
    "legacyBackupHasNoCompletePrivateRoutingWitness": null,
    "originalPrivateRecoveryMembershipOrRoutingChanged": null,
    "completeLibraryBackupExceeds64MiBOr5000Members": null,
    "originalPrivateEvidenceCannotScopedCompletelyWithoutReadingAnotherLibrary": null,
    "captureOriginalLibraryIdentityDiffers": null,
    "privateRecordSOriginalLibraryIdentityDiffers": null,
    "cloneTrashHasDifferentOriginalWorkspace": null,
    "cloneTrashRequiresOriginalCreateTree": null,
    "cloneTrashEscapedOriginalReceiver": null,
    "cloneTrashLacksPlacedContentRole": null,
    "cloneTrashLacksExactOriginalOutput": null,
    "cloneTrashDiffersFromOriginalRoleAndFileRevision": null,
    "cloneTrashLacksOriginalMaterializedDirectory": null,
    "cloneTrashLacksOriginalMaterializedFile": null,
    "cloneTrashNodeLacksExactOriginalBirth": null,
    "cloneTrashDirectoryMarkerDiffersFromExactRole": null,
    "originalCommittedOperationHasNoMatchingRetainedNodeRoot": null,
    "selectExactNodeIdentityFromOperationSRetainedTrashRoots": null,
    "retainedCanonicalSourceNotOriginalAdmittedObject": null,
    "originalTrashPlansDisagreeOnRetainedPhysicalTree": null,
    "originalTrashRootsExceedBoundedOperationScope": null,
    "admittedNodeUnavailable": {
      "nodeId": "text"
    },
    "admittedSourceObjectMissing": {
      "nodeId": "text"
    },
    "sourceAdmissionChangedDuringCapture": {
      "path": "text"
    },
    "trashedNodeDeclarationDamaged": {
      "nodeId": "text"
    },
    "trashedNodeIdentityDuplicate": {
      "nodeId": "text"
    },
    "trashAdmissionChangedDuringCapture": {
      "path": "text"
    },
    "theOpenedSourceObjectWasReplaced": null,
    "previewInputIsOutsideItsActualRoot": null,
    "previewPathIsNotUnicode": null,
    "previewInputPathsAreNotUnique": null,
    "theOpenedSourceIsOutsideItsActualRoot": null,
    "previewInputExceedsTheComplete64MiBBudget": null,
    "theOpenedSourceObjectChangedDuringCapture": null
  },
  "error.core.profileIdentity": {
    "profileHasNoQualifiedParent": null
  },
  "error.core.queryScope": {
    "scopeReferenceAndAdmittedWorkspaceDiffer": null,
    "scopeOutsideSelectedPhysicalRoot": null,
    "ambiguousAdmittedScopePlacement": null,
    "noOriginalNodePlacementProvesSelectedScope": null,
    "admittedDirectoryMarkerRequired": null,
    "directoryMarkerAndExpectedPhysicalObjectDiffer": null,
    "noCommittedDirectoryPlacementProvesExactObject": null,
    "nodeReferenceBelongsToAnotherWorkspace": null,
    "selectedSourceHasNoOriginalPhysicalAdmission": null,
    "currentOwnerDeclarationAndOriginalAdmissionDiffer": null,
    "sourceOutsideSelectedPhysicalRoot": null,
    "noCommittedNodePlacementProvesExactObject": null,
    "scopeWitnessBelongsToAnotherRoot": null,
    "selectedScopeObjectChanged": null,
    "nodeWitnessBelongsToAnotherRoot": null,
    "selectedSourceObjectChanged": null,
    "previouslyCommittedLibraryRulesMissingAbsenceNotLegacyDefault": null,
    "chooseLiveOrTrashExplicitly": null,
    "selectedPhysicalObjectOutsideLibrary": null,
    "selectedObjectInAnotherLifecycle": null,
    "selectExactRetainedTrashTreeNotTrashContainer": null,
    "trashTreeLacksOriginalCommittedPhysicalPlacement": null
  },
  "error.core.recognition": {
    "originalResourceAllocationMissing": null,
    "provenanceResourceMissing": null
  },
  "error.core.resource": {
    "selectedResourceMissing": null,
    "selectedResourceRefBelongsToAnotherWorkspace": null,
    "resourceOwnerSActualDirectoryChanged": null,
    "unsupportedOwnedResourceManifest": null,
    "selectedResourceRefNotRegisteredByOwner": null,
    "selectedResourceHasAmbiguousRegistration": null,
    "selectedResourceHasNoExactRelativeLocator": null,
    "configuredResourceLocatorDiffersFromSelectedRegistration": null,
    "missingInputRequiresCurrentlyAcceptedExactRegistration": null,
    "missingInputHasNoOriginalCommittedOwnerBoundResourceBirth": null,
    "actualResourceOutsideQualifiedOwnerDirectory": null,
    "actualResourceDoesNotOccupyRegisteredLocator": null,
    "resourceObjectHasNoOriginalOwnerBoundCoreBirth": null,
    "exactOriginalResourceVersionNoLongerCurrentNoLatestOrHistoricalFallbackWasUsed": null,
    "missingResourceEvidenceBelongsToAnotherConfiguredRoot": null,
    "originalRegistrationRevisionQualificationChanged": null,
    "resourceEvidenceBelongsToAnotherConfiguredRoot": null,
    "originalResourceRevisionQualificationChanged": null
  },
  "error.core.resourceCollection": {
    "originalImportedSourceAdmissionAmbiguous": null,
    "exactSlotHasNoCommittedOriginalDOCXSourceProducer": null,
    "originalResourceOwnerUnavailable": null,
    "selectedResourceOwnerChanged": null,
    "collectionMembershipRequiresCurrentlyAcceptedExactManifest": null,
    "originalCollectionPlacementOrderingUnavailable": null,
    "originalCollectionPlacementEvidenceUnavailable": null,
    "originalCommittedResourceManifestMissingItCannotReinitialized": null,
    "originalImportOwnerEvidenceUnavailable": null,
    "originalImportOwnerAdmissionUnavailable": null,
    "collectionEvidenceBelongsToAnotherConfiguredRoot": null,
    "originalCollectionRevisionQualificationChanged": null,
    "uninitializedCollectionCannotSupplyGuardedPositivePlanDependency": null
  },
  "error.core.sync": {
    "manifestExceeds4MiB": null,
    "unsupportedOrOversizedManifest": null,
    "duplicateObjectRevisionOrInvalidPredecessorSet": null,
    "everyPortableFileRequiresExactDistinctContentRevision": null,
    "placementParentMustTypedNodeOrDirectory": null,
    "contentStateMustRetainExactBoundedFiles": null,
    "caseCollidingFileNames": null,
    "configurationMustHaveExactContentRole": null,
    "invalidDependencyCut": null,
    "blobDigestMismatchOrSizeLimit": null,
    "blobCollision": null,
    "replicaContentBudgetExceeded": null,
    "wrongWorkspaceOrManifestDigest": null,
    "manifestCollision": null,
    "replicaHistoryBudgetExceeded": null,
    "replicaMetadataContentBudgetExceeded": null,
    "replicaOperationAlreadyHasAnotherExactManifest": null,
    "unknownManifest": null,
    "selectBoundedNonemptySetOfContentObjects": null,
    "selectedObjectHasNoAdmittedContent": null,
    "cutIncludesUnadmittedHistory": null,
    "manifestNotAdmitted": null,
    "unrelatedGenesisForWorkspace": null,
    "predecessorsDoNotMatchCompleteParentCutOrRevisionWasReused": null,
    "cannotRetireObjectWasNeverBorn": null,
    "portableFileRevisionWasReusedForOtherBytesOrOwner": null,
    "dependencyDoesNotMatchParentCut": null,
    "expectedCanonicalUUID": null,
    "expectedSHA256Digest": null,
    "unsafePortablePathComponent": null,
    "portablePathTooLong": null,
    "runtimeControlFileNotPortableContent": null,
    "selectFiniteNonemptyInstalledObjectCut": null,
    "selectedObjectNotInstalledInReplica": null,
    "adoptionCutExceeds5000Files": null,
    "adoptionCutExceeds64MiB": null,
    "selectedInstalledLeafWasPhysicallyReplaced": null,
    "selectedInstalledObjectsHaveNoObservedExternalChange": null,
    "originalOperationNamesDifferentObservedContent": null,
    "adoptionRequiresFiniteNonemptyObservedCut": null,
    "adoptOnlyExactCurrentBytesWithTheirOriginalObservedSnapshotBasis": null,
    "selectedInstalledObjectUnavailable": null,
    "reviewEachExactInstalledObjectVersionOnceBeforeAdopting": null,
    "onlyLeafAlreadyBelongingToSelectedInstalledObjectCanAdopted": null,
    "onlyOriginallyInstalledMemberInExplicitCutCanObservedAsRemoved": null,
    "includeInstalledPlacementParentInReviewedAdoptionCut": null,
    "completeAdoptionMemberCutExceeds5000Slots": null,
    "removedMemberObservationRequiresOriginalNegativeSnapshot": null,
    "missingInstalledMemberMustHaveExplicitOriginalRemovedMembersObservation": null,
    "completeAdoptionInputCutExceeds64MiB5000Files": null,
    "observedAdoptionBytesChangedAfterReview": null,
    "unselectedObjectMemberDiffersFromInstalledVersion": null,
    "installedLeafNoLongerHasRetainedOriginalPhysicalBinding": null,
    "adoptedResourceNotOriginalOwnerBoundPhysicalObject": null,
    "adoptedDirectoryLacksOriginalPhysicalAdmission": null,
    "adoptionProofExceedsCompleteInputBudget": null,
    "onlyOriginalRegisteredResourceRemovedFromExactObservedOwnerManifestCanAdoptedAsAbsent": null,
    "removedResourceLacksOriginalOwnerBoundPhysicalAdmission": null,
    "removedResourceSCanonicalOwnerWasReplaced": null,
    "removedResourceSOriginalManifestWasReplaced": null,
    "installedRevisionHasAmbiguousPhysicalEvidence": null,
    "initialReplicaPhysicalEvidenceAmbiguous": null,
    "legacyInstalledLeafHasNoRetainedOriginalPhysicalEvidenceCurrentPathsCannotReconstructIt": null,
    "includeInstalledSchemaInReviewedAdoptionCut": null,
    "includeInstalledRulesInReviewedAdoptionCut": null,
    "previouslyCommittedRulesUnavailable": null,
    "observedAuthorDeclarationNotValidUnderReviewedSchema": null,
    "observedTypedReferenceClosureIncomplete": null,
    "typedReferenceRequiresExplicitQualifiedDependencyInWorkspace": null,
    "includeEveryActualTypedTargetInExactReviewedAdoptionCut": null,
    "actualConfigurationOutsideInstalledCutMustExplicitlyHandledBeforeAdoptingSource": null,
    "cancelExactOriginalSyncProposal": null,
    "replicaOperationAlreadyNamesDifferentInput": null,
    "hydrateSelectedIncompleteTransactionBeforeApplyingContent": null,
    "reviewExactCurrentConflictBranchesBeforeResolving": null,
    "reviewedConflictHasChangedSemanticDependenciesUseExplicitTypedRevalidationDecision": null,
    "selectedTransactionHasUnresolvedConcurrentVersions": null,
    "incomingVersionRequiresRevalidationAgainstChangedSemanticDependencies": null,
    "mergeContentExceedsBoundedOperationBudget": null,
    "changedOrNewRetiredObjectRequiresOriginalGuardedStructureApplication": null,
    "placementRetirementAndFileRemovalRequireGuardedStructureApplication": null,
    "actualLocalContentDiffersFromInstalledReplicaBasePreserveAndExplicitlyAdoptItFirst": null,
    "incomingApplicationExceeds64MiB5000FileTransactionBudget": null,
    "selectedObjectsAlreadyHaveTheseInstalledVersions": null,
    "localCommitChangedReviewedReplicaBasis": null,
    "receivedVersionsChangedAfterReviewRetainOriginalProposalAndReviewAgain": null,
    "combinedStructureContentChangesRequireOneCompleteGuardedPlanReceivedVersionsRetained": null,
    "tooManyCompoundCreateOnlyDirectories": null,
    "compoundByteBudgetOverflow": null,
    "compoundFileBudgetOverflow": null,
    "compoundProofExceeds64MiB5000Files": null,
    "originalDirectoryChangedWhileQualifyingPlannedParent": null,
    "originalSourceChangedWhileQualifyingPlannedParent": null,
    "compoundFinalChildSlotOccupiedByAnotherDirectory": null,
    "installedSubtreeMemberMissing": null,
    "subtreeHasExternalEditPreserveAndAdoptItFirst": null,
    "movedNodeIdentityDiffersFromOriginalAdmission": null,
    "movedResourceIdentityDiffersFromOriginalAdmission": null,
    "movedDirectoryIdentityDiffersFromOriginalAdmission": null,
    "relocationPrerequisiteHasExternalChange": null,
    "unmovedContentParticipantLostOriginalIdentity": null,
    "retiredResourceLostOriginalPhysicalAdmission": null,
    "retiredResourceChangedDuringPlanning": null,
    "newIncomingFilenameOccupiedByLocalContent": null,
    "incomingCreationOccupied": null,
    "incomingResourceChangedAdmittedIdentity": null,
    "registryNoLongerHasOriginalObservedAdmission": null,
    "previouslyCommittedRulesCannotReconstructedAsNewMissingConfiguration": null,
    "compoundDirectoryBudgetExceeded": null,
    "relocationIncludingPrerequisitesExceeds64MiB5000FileBudget": null,
    "installedPhysicalEvidenceUnavailable": null,
    "compoundInputDiffersFromExactInstalledPhysicalVersionAdoptExternalContentFirst": null,
    "createReplicaOutsidePrivateStateAndExistingLibraries": null,
    "eachCoreStateOwnsOneReplicaOfWorkspaceUseIndependentPrivateState": null,
    "selectedContentHasIncompleteReceivedTransactionHydrateItBeforeCreatingReplica": null,
    "chooseOrMergeEveryConflictingObjectInSelectedTransactionClosure": null,
    "replicaCreationExceeds64MiBOr5000Files": null,
    "onlyExactOriginalRegisteredResourceLeavesCanJoinMemberRetirementOtherMissingRolesNeedTheirOriginalStructureProof": null,
    "operationDoesNotNameSameSyncSetup": null,
    "useExistingReplicaBindingAndOriginalOperation": null,
    "syncSetupRequiresQualifiedContentInventory": null,
    "syncSetupRequiresOriginalCompleteTagsCapture": null,
    "replicaManagementRequiresLocalOwner": null,
    "resumeOrResolveOriginalReplicaSetupBeforeAllocatingAnother": null,
    "rootDoesNotHaveOneCommittedReplicaBinding": null,
    "observedConfigurationHasNoInstalledBasisExplicitlyHandleItBeforePublishing": null,
    "installedInputPhysicalEvidenceUnavailable": null,
    "observedOperationInputDiffersFromReplicaBaseExplicitlyAdoptExternalContentFirst": null,
    "observedConfigurationHasNoInstalledBasisExplicitlyHandleItBeforeSaving": null,
    "installedSourcePhysicalEvidenceUnavailable": null,
    "observedFileDiffersFromOriginalInstalledPhysicalBasisExplicitlyAdoptExternalContentFirst": null,
    "admitContainingDirectoryBeforeSynchronizingChildren": null,
    "currentBytesDifferFromReplicaSObservedBasePreserveAndExplicitlyAdoptExternalContentBeforePublishing": null,
    "explicitlyReviewedReceivedCutUnavailable": null,
    "revalidationBlobsExceed5000Files64MiB": null,
    "explicitlyReviewedInstalledCutChangedBeforePreparation": null,
    "completeExplicitlyReviewedReceivedTransactionReadCutChanged": null,
    "selectedReceivedObjectUnavailable": null,
    "explicitlyChosenBaseNoLongerCurrentBranch": null,
    "preserveMustRetainExactSelectedNativeState": null,
    "everyConcurrentDependencyNeedsExplicitDecision": null,
    "changedDependencyNeedsOwnSemanticDecision": null,
    "selectBoundedNonemptyReviewedCut": null,
    "originalReceivedManifestMissing": null,
    "reviewedFileMetadataExceeds5000Records": null,
    "receivedFileRevisionMissing": null,
    "reviewedCutJSONExceeds16MiB": null,
    "lifecycleParentClosureCyclicOrExceedsBudget": null,
    "exactLifecycleParentOutsideChosenCut": null,
    "semanticEvidenceExceeds5000Records": null,
    "semanticMetadataExceeds64MiB": null,
    "retainedSemanticClosureExceeds64MiB": null,
    "actualSemanticTargetHasNoAcceptedReceivedState": null,
    "chooseExactSemanticDependencyStateBeforeRevalidation": null,
    "semanticObjectHasNoAcceptedReceivedVersionSet": null,
    "exactSemanticInputBlobMissing": null,
    "semanticInputBudgetOverflow": null,
    "semanticInputsExceed64MiB5000Files": null,
    "chosenStateHasNoExactRequiredInput": null,
    "chosenInputLacksPortableFileRevision": null,
    "exactNodeSourceRequired": null,
    "chosenSourceChangesCanonicalNodeIdentity": null,
    "unsupportedHistoricalSemanticRole": null,
    "historicalSemanticBlobDescriptorAbsent": null,
    "retainedFileRevisionHasAmbiguousSemanticBytes": null,
    "exactPinnedSemanticFileRevisionUnavailable": null,
    "bundledSchemaUnavailable": null,
    "chosenSchemaRetired": null,
    "explicitlyChosenSchemaInvalid": null,
    "chosenRulesRetired": null,
    "typedTargetOutsideSelectedWorkspace": null,
    "chosenTagRegistryHasNoUniqueTypedTarget": null,
    "chooseUniqueOwnerOfActualTypedResource": null,
    "typedTargetKindUnsupported": null,
    "chosenCitationWorkRetired": null,
    "chosenWorkControlUnavailable": null,
    "chosenCitationTargetNotWork": null,
    "chosenWorkPublicationUnavailable": null,
    "chosenWorkPublicationAbsentOrInvalid": null,
    "chosenSavedDefinitionsMalformed": null,
    "chosenQueryReferencesNotExactNativeControls": null,
    "chosenDefinitionKeysAmbiguousOrComputed": null,
    "embeddedQueryLacksExactPlanOrBinding": null,
    "chosenDefinitionNamesAnotherSchemaAuthorityOrLanguage": null,
    "queryCallClosureInvalidOrCyclic": null,
    "pinnedCalleeSourceChangesLogicalOwnerIdentity": null,
    "exactCurrentPinnedCalleeMissing": null,
    "queryOwnerClosureExceeds64Records": null,
    "schemaCompatibilityCannotProved": null,
    "originalQueryBaselineIncompatibleWithChosenCurrentSchema": null,
    "completeStaticQueryReadClosureCannotProved": null,
    "tagStructureRetainedBudgetOverflow": null,
    "retainedSemanticClosurePlusTagStructureExceeds64MiB": null,
    "queryNotTypedUnderExactCalleeBaselineClosure": null,
    "exactProviderValidatorSeriesRequirementsCannotProved": null,
    "actualCallClosureInvalid": null,
    "exactClosedQueryCalleeProviderPreflightInvalid": null,
    "calleeSchemaRoleLanguageInvalid": null,
    "exactRetainedSchemaBaselineInvalid": null,
    "queryBaselineClosureExceeds64Records": null,
    "nestedQueryScopeCannotProved": null,
    "exactDirectoryIdentityHasAmbiguousRoles": null,
    "exactDirectoryScopeUnavailable": null,
    "semanticRevalidationRequiresExactStableQueryScope": null,
    "queryLifecycleClosureInvalid": null,
    "chosenSourceViolatesKnownFieldsRequiredInputsOrTypeConstraints": null,
    "declaredTypedReferenceClosureUnavailable": null,
    "knownFieldHasInvalidComputedReferenceControls": null,
    "citationDeclarationNotExactNativeControl": null,
    "chosenPublicationValuesCannotProduceAccurateBibliography": null,
    "chosenAnnotationsMalformed": null,
    "revalidationNeedsOneBoundedExplicitStateCut": null,
    "hydrateCompleteReviewedTransactionBeforeSemanticRevalidation": null,
    "reviewCompleteReceivedBranchSetExactlyOnce": null,
    "reviewExactChosenCurrentBranch": null,
    "preserveCannotModifySelectedNativeState": null,
    "explicitAfterStateDiffersFromReviewedProposal": null,
    "chosenObjectNotInAcceptedReceivedHistory": null,
    "everyConcurrentOrRepairedDependencyNeedsOwnExplicitResolution": null,
    "reviewExactCompleteDependencyVersionsBeforeRevalidation": null,
    "reviewedDependencyCutDiffersFromActualSemanticReadClosure": null,
    "exactSemanticEvidenceRemainsUnfulfilled": null,
    "originalEvidenceDoesNotMatchReviewedInstalledCut": null,
    "installedFileRevisionLacksOriginalObservationOrReplicaInitializationBinding": null,
    "exactAdmittedDefinitionControlUnavailable": null,
    "exactSelectedSourceLacksAdmittedDefinitionKey": null,
    "previouslyCommittedRulesMissingAbsenceNotLegacyDefault": null,
    "exactAnnotationInputMalformed": null,
    "actualQueryLifecyclesUnavailable": null,
    "actualQueryRequiresCompleteOriginalAdmittedCut": null,
    "originalAdmittedQueryCutNoLongerRetained": null,
    "actualQueryProductsUnavailable": null,
    "actualQueryScopeUnavailable": null,
    "exactNativeNoteProductMissing": null,
    "exactActualQueryProviderInvocationInvalid": null,
    "actualNativeProductDemandInvalid": null,
    "exactActualQueryProviderInvocationIncomplete": null,
    "nativeInputOutsideOriginalRoot": null,
    "exactDefaultStyleSelectorUnavailable": null,
    "exactDefaultStyleBelongsToAnotherWorkspace": null,
    "selectedStyleEntryFunctionUnsupported": null,
    "originalStyleResourceBindingMissing": null,
    "originalStyleRegistryVersionUnsupported": null,
    "exactStyleResourceBindingAmbiguous": null,
    "originalStyleSourceMissing": null,
    "originalStyleNotUTF8": null,
    "originalReviewMembershipChangedBeforeNativeCapture": null,
    "actualReviewLifecycleClosureUnavailable": null,
    "actualQueryMembershipNotNode": null,
    "exactReviewSourceMissing": null,
    "exactReviewSourceNotUTF8": null,
    "exactReviewScopeUnavailable": null,
    "reviewScopeBelongsToAnotherWorkspace": null,
    "exactReviewScopeLocationMissing": null,
    "exactNativeReviewBlobMissing": null,
    "continueExactReadOnlyNativeReviewClosureBeforePreparing": null,
    "originalReviewReplicaChanged": null,
    "exactNativeReviewCutChangedWhileWorkerRan": null,
    "actualNativeReviewMembershipChanged": null,
    "actualNativeDependencyHasNoReceivedVersion": null,
    "nativeDependencyDiscoveryExceededOriginal32NoteWorkerBudget": null,
    "operationIdAlreadyNamesDifferentInput": null,
    "originalOperationBelongsToAnotherRequest": null,
    "reviewedNativeDependencyCutDiffersFromExactActualReads": null,
    "originalPrivatePlanInputChangedWhileNativeWorkerRan": null,
    "originalNativeInputParentChanged": null,
    "originalNativeNegativeDependencyChanged": null,
    "originalNativeBaseMissing": null,
    "nativeInputDisappearedDuringCapture": null,
    "nativeCompileInputChangedDuringCapture": null,
    "nativeAfterInputLocatorsOverlap": null,
    "originalInstalledNativeInputMissing": null,
    "originalInstalledNativeInputHasExternalEditOrReplacement": null,
    "nativeResourceRemovalHasNoOriginalPlanMemberRetirement": null,
    "nativeResourceRemovalDiffersFromOriginalPlanFI": null,
    "retiredResourceConflictsWithPlannedAfterOutput": null,
    "nativeAfterInputExceeds5000Files64MiB": null,
    "adoptAndExplicitlyReviewOriginalSettingsConfigurationBeforeStrongNativeValidation": null,
    "selectedStyleHasNoOriginalAdmittedNodeOwner": null,
    "originalStyleOwnerOutsideReviewedCut": null,
    "originalStyleNodeResourceRoleDoesNotMatchExactSelectedState": null,
    "selectedStyleNotOriginalAdmittedResourceObject": null,
    "newStyleLacksOriginalCreateOnlyResourceMaterialization": null,
    "oneExactNativeSourceHasCompetingAfterLocators": null,
    "strongNativeValidationRequiresAtMost32ExactNotes": null,
    "nativeMainSourceDiffersFromOriginalExactAfterImage": null,
    "nativeInputProvenanceExceedsBoundedMetadataBudget": null,
    "nativeWorkerDidNotReturnEveryExactCompile": null,
    "nativeCompilerReadRequiresExplicitExactObjectInReviewedCut": null,
    "originalNativeInputMembershipChangedDuringCapture": null,
    "invalidNativeNegativeDependency": null,
    "compilerOmittedExistingOriginalNativeInput": null,
    "originalNativeNegativeNamespaceUnavailable": null,
    "nativeInvocationHasNoOriginalSemanticOwner": null,
    "nativeDependencyHasNoExactReviewedReceivedVersions": null,
    "reviewedNativePlacementContainsCycle": null,
    "exactReviewedNativeParentMissing": null,
    "bindReviewToOriginalOperationIdBeforeValidatingNewlyRetiredNativeSource": null,
    "actualQueryLifecycleClosureUnavailable": null,
    "originalTransactionDependencyClosureExceeds5000Objects": null,
    "selectedDependencyHasNoAcceptedReceivedState": null,
    "originalTransactionManifestMissing": null,
    "originalDependencyHasNoAcceptedReceivedState": null,
    "originalDependencyManifestMissing": null,
    "semanticReviewBlobsExceedOriginalSyncBudget": null,
    "originalInstalledCutChangedDuringSemanticPreparation": null,
    "exactReviewedInstalledAdoptionBasisChanged": null,
    "exactHistoricalSemanticBytesMissing": null,
    "actualSemanticEvidenceEscapedExactReviewedCut": null,
    "originalWriterCaptureChangedBeforeSemanticFreezing": null,
    "originalQueryMembershipDiffersFromWriterCut": null,
    "originalTrashQueryMembershipDiffersFromWriterCut": null,
    "frozenSemanticReadsExceedOriginalWriterTransactionBudget": null,
    "retainedSemanticInputsExceedOriginalApplicationBudget": null,
    "explicitlyAbsentSemanticConfigurationArrivedAfterReview": null,
    "exactRetainedSemanticInputNoLongerAvailable": null,
    "specifiedReceivedObjectRevisionNotAdmitted": null,
    "specifiedObjectRevisionUnavailable": null,
    "specifiedRevisionHasNoSuchFile": null,
    "specifiedExactHistoryBlobUnavailable": null,
    "historyPageSizeMustBetween1And100": null,
    "cursorDoesNotBelongToSpecifiedObjectSReceivedRecords": null,
    "receivedHistoryRecordExceedsPageBudget": null,
    "managedSyncLocalOwnerOperation": null,
    "transportMustOutsideCoreSPrivateStateAndWorkingLibraries": null,
    "newFileContentRoleRequired": null,
    "incomingDirectoryOccupied": null,
    "canonicalSourceBlobUnavailable": null,
    "compoundCreateOutputOverlap": null,
    "compoundIncomingFilesOverlap": null,
    "compoundResourceOwnerIdentityDuplicate": null,
    "compoundParticipantAddressesOverlap": null,
    "compoundPlacementParentOrCycle": null,
    "receiverControlReplacementForbidden": null,
    "directoryIdentityChanged": null,
    "directoryMarkerRoleMismatch": null,
    "ownedResourceBindingDuplicateOrInvalid": null,
    "ownedResourceBindingIncomplete": null,
    "explicitExternalAdoptionIntentRequired": null,
    "replicaApplicationIntentRequired": null,
    "replicaCreationIntentRequired": null,
    "incomingCanonicalNodeIdentityChanged": null,
    "incomingContentMissing": null,
    "incomingFileOutsideRoot": null,
    "incomingFilesOverlap": null,
    "incomingResourceAdmissionMismatch": null,
    "ownedResourceManifestInvalid": null,
    "originalDirectoryAdmissionMissing": null,
    "originalNodeAdmissionChanged": null,
    "mergeContainsUnrelatedBlobs": null,
    "mergedContentOrPredecessorInvalid": null,
    "incomingFileBlobMissing": null,
    "newNodeParticipantOverlap": null,
    "newConfigurationParticipantOverlap": null,
    "newDirectoryMarkerMissing": null,
    "newResourceOwnerIdentityDuplicate": null,
    "nodeCanonicalSourceMissing": null,
    "competingAdoptionObservations": null,
    "observedLeafAdoptionDuplicate": null,
    "frozenProposalCancellationRequired": null,
    "retirementRequiresPlacedContent": null,
    "originalWorkspaceControlUnavailable": null,
    "placementParentOrCycle": null,
    "portableNodeDeclarationMismatch": null,
    "receiverFilesOverlap": null,
    "receiverPathOutsideRoot": null,
    "replicaIdentityChanged": null,
    "replicaBindingIdentityMismatch": null,
    "resourceIdentityDuplicateAcrossObjects": null,
    "resourceIdentityMissing": null,
    "resourceNodeOwnerMissing": null,
    "resourceManifestUnavailable": null,
    "resourcePathMissing": null,
    "resourceReferenceIdentityMissing": null,
    "resolutionSelectionBoundedNonempty": null,
    "selectedFileBlobMissing": null,
    "selectedLibraryReplicaFamilyMismatch": null,
    "selectedObjectUnavailable": null,
    "semanticEvidenceOriginalTransactionRequired": null,
    "tagRegistryOriginalObservationChanged": null,
    "originalRetiredSourceUnavailable": null,
    "retainedSyncProposalRequired": null,
    "receiverDirectoryOwnerConflict": null,
    "mergeBlobsUnexpected": null,
    "originalSetupEvidenceInvalid": null
  },
  "error.core.transactionRecovery": {
    "chooseActionPermittedByInspectedOriginalPlan": null,
    "keepingCurrentPermittedOnlyWhenAllOriginalMembersCoherentlyAtTheirVerifiedBeforeState": null,
    "originalPlanHasUnavailableChangedOrIncoherentMembersPreserveCurrentAndOriginalBeforeAfterImagesForExplicitRepair": null,
    "replicaSetupBindingUnavailable": null,
    "originalCommittedWorkspaceBindingUnavailable": null,
    "originalWorkspaceIdentityChanged": null,
    "frozenChangeLacksRecoveryMember": null,
    "recoveryWriteHasNoExactAfterImage": null,
    "afterVerificationChangedBeforeOriginalDecision": null,
    "frozenWriteTargetLacksParent": null,
    "missingRelocationCanonicalPreimage": null,
    "placementMemberParentChanged": null,
    "placementMemberObjectChanged": null,
    "directoryOutsideOriginalMove": null
  },
  "recovery": {
    "attemptFenced": null,
    "originalDecisionExists": null,
    "currentFileRetained": null,
    "libraryCreationIncomplete": null,
    "createTargetAbsent": null,
    "bytesObservationOnly": null,
    "currentFilesRetained": null,
    "operationPending": {
      "operationId": "text"
    },
    "frozenPlanRetained": {
      "planId": "text"
    },
    "replicaCutUnqualified": null,
    "tagsRoleUnqualified": null,
    "writeParentBindingMissing": null,
    "absentParentReplaced": null,
    "absentParentUnavailable": null,
    "directoryMatches": null,
    "directoryChanged": null,
    "currentBytesGuarded": null,
    "objectBindingUnproven": null,
    "materializedObjectMissing": null,
    "parentHasNoMember": null,
    "memberParentAbsent": null,
    "createdDirectoryBindingRequired": null,
    "plannedDirectoryAbsent": null,
    "materializedDirectoryMissing": null,
    "canonicalRenameIntermediate": null,
    "relocationMembershipChanged": null,
    "operationUnresolved": {
      "operationId": "text"
    },
    "compoundDirectoryParent": null,
    "compoundNamespaceRetained": null,
    "compoundFileRetained": null,
    "compoundCreateOutput": null,
    "retiredResourceRetained": null
  },
  "error.engine.citations": {
    "citationOwnerBudget": null,
    "citationDeclarationRequired": null,
    "citationEntryBudget": null,
    "citationKeyInvalid": null,
    "citationWorkRequired": null,
    "citationRenameSourceUnavailable": null,
    "citationRenameCoverageIncomplete": null,
    "citationSourceStale": null,
    "citationEditSourceRequired": null,
    "citationInsertionBoundaryInvalid": null,
    "citationInsertionWriterRequired": null,
    "citationTargetUnavailable": null,
    "citationTargetStaticRequired": null,
    "citationTrailingArgumentsUnavailable": null,
    "citationReadbackFailed": null,
    "citationAsciiKeyRequired": null,
    "citationAliasLabelConflict": null,
    "citationKeyOtherWork": null,
    "citationExistingAliasRequired": null,
    "citationKeyUnboundConflict": null,
    "citationAliasChoiceRequired": null,
    "citationSuggestionInvalid": null,
    "citationSuggestionBudget": null,
    "citationEntriesUnavailable": null,
    "citationOwnerAmbiguous": null,
    "citationDocumentIdentityChanged": null,
    "citationDistinctKeyRequired": null,
    "citationBindingRequired": null,
    "citationKeySourceOrDestinationInvalid": null,
    "citationDocumentLabelCollision": null,
    "citationRenameReadbackFailed": null,
    "crossReferenceBindingUnverified": null,
    "crossReferenceUniqueLabelRequired": null,
    "crossReferenceDistinctLabelRequired": null,
    "crossReferenceMarkerSemanticsChanged": null,
    "crossReferenceLabelInvalid": null,
    "crossReferenceLabelBindingRequired": null,
    "crossReferenceDestinationUsed": null,
    "crossReferenceSourceStale": null,
    "crossReferenceMainSourceRequired": null,
    "crossReferenceTargetUnsupported": null,
    "crossReferenceAuthorLabelExists": null,
    "crossReferenceTargetRewriteRejected": null,
    "crossReferenceReadbackFailed": null,
    "nativeLinkBindingRequired": null,
    "crossReferenceLinkBindingRequired": null,
    "nativeLinkSourceStale": null,
    "nativeLinkDirectRequired": null,
    "nativeLinkStaticTargetRequired": null,
    "nativeLinkSpreadUnsupported": null,
    "nativeLinkPlainBodyRequired": null,
    "nativeLinkFormattedBodyPreserved": null,
    "nativeLinkWriterUnavailable": null,
    "insertionBindingUnverified": {
      "binding": "text"
    },
    "sourceGeneratedOrReused": null,
    "optionsDynamic": null
  },
  "error.engine.editor": {
    "richStyleUnverified": null,
    "cellTextInvalid": null,
    "stringInvalid": null,
    "nativeStringReadbackFailed": null,
    "sourceStale": null,
    "sourceSyntaxInvalid": null,
    "textSlotUnavailable": null,
    "imageBindingUnverified": null,
    "bodyInsertionUnavailable": null,
    "headingLevelUnverified": null,
    "mathUnavailable": null,
    "rawUnavailable": null,
    "cellSlotUnavailable": null,
    "textReadbackNontext": null,
    "textBoundaryUnavailable": null,
    "rangeStaleOrInvalid": null,
    "constructUncertified": null,
    "patchesOverlap": null,
    "nativeReparseFailed": null,
    "headingLevelBounds": null,
    "mathDelimitersUnsupported": null,
    "mathInvalid": null,
    "imagePathInvalid": null,
    "listCountBounds": null,
    "linkSchemeUnsupported": null,
    "rawBudget": null,
    "codeLanguageInvalid": null,
    "subtitleTitleRequired": null,
    "titleSetterUnavailable": null,
    "titleCommentAmbiguous": null,
    "titleArgumentUnavailable": null,
    "titleSeparatorAmbiguous": null,
    "runInRootScopeRequired": null,
    "runInScopeUncertified": null,
    "runInParagraphRequired": null,
    "headingLabelAmbiguous": null,
    "tableRectangleRequired": null,
    "listItemUnavailable": null,
    "listIndentAmbiguous": null,
    "listIndentPredecessorRequired": null,
    "listAlreadyOutermost": null,
    "formattedListSplitUnsupported": null,
    "listSplitBoundaryInvalid": null,
    "formatBindingUnverified": null,
    "formatEndpointsUnavailable": null,
    "formatCrossesSlots": null,
    "formatEmptySelection": null,
    "formatSplitsNativeEscape": null,
    "formatCrossesUncertifiedContent": null,
    "titleNotLossless": {
      "status": "text"
    },
    "subtitleNotLossless": {
      "status": "text"
    },
    "runInBindingUnverified": {
      "binding": "text"
    }
  },
  "error.engine.everyday": {
    "rootBlockUnavailable": null,
    "multilineConversionUnsupported": null,
    "headingConversionUnverified": null,
    "listBindingUnverified": null,
    "blockConversionUnsupported": null,
    "conversionChangesStructure": null,
    "rootBlockNotCurrent": null,
    "moveDirectionUnknown": null,
    "adjacentBlockUnavailable": null,
    "blockMovementBarrier": null
  },
  "error.engine.lib": {
    "literalTextInvalid": null
  },
  "error.engine.numbering": {
    "numberingBounds": null,
    "numberingExclusionInvalid": null,
    "numberingExclusionUnmatched": null,
    "numberingReadbackFailed": null
  },
  "error.engine.style": {
    "styleSourceStale": null,
    "parameterNotLossless": {
      "parameter": "text"
    },
    "parameterInvalid": {
      "parameter": "text"
    }
  },
  "error.engine.world": {
    "frozenPathRelativeRequired": null,
    "frozenPathUtf8Required": null,
    "frozenPathControlsUnsupported": null,
    "sourceByteBudget": null,
    "dependencyRootLinkUnsupported": null,
    "mainRootConfinementRequired": null,
    "mainParentMissing": null,
    "mainOutsideRoot": null,
    "mainPathInvalid": null,
    "mainPathLinkUnsupported": null,
    "styleByteBudget": null,
    "styleEntryIdentifierRequired": null,
    "styleRelativePathRequired": null,
    "stylePathInvalid": null,
    "styleAliasesMain": null,
    "authorSourceReservedPath": null,
    "frozenFileReservedPath": null,
    "frozenStyleMismatch": null,
    "authorFileReservedPath": null,
    "frozenRootAbsoluteRequired": null,
    "frozenMainOutsideRoot": null,
    "frozenMainByteBudget": null,
    "frozenFileByteBudget": null,
    "frozenInputSizeOverflow": null,
    "frozenInputByteBudget": null,
    "frozenMainMismatch": null,
    "frozenPathDuplicate": null,
    "frozenVirtualPathInvalid": null,
    "dependencyRootUnavailable": null,
    "mainDirectoryUnavailable": null,
    "styleVirtualPathInvalid": null,
    "runtimeEntryPathInvalid": null,
    "packagesUnavailable": null,
    "frozenPackagesUnavailable": null,
    "dependencyCountBudget": null,
    "dependencyByteBudget": null,
    "totalDependencyByteBudget": null
  },
  "error.engine.notes": {
    "sourceStale": null,
    "frozenIntentUnsupported": null,
    "frozenMainUnauthorized": null,
    "frozenModuleMismatch": null,
    "frozenOutputUnavailable": null,
    "endnoteOriginUncertified": null,
    "endnoteCallOriginUnavailable": null,
    "noteBodySlotRequired": null,
    "noteBodyInvalid": null,
    "noteOriginUnavailable": null,
    "endnotesFrozenInputRequired": null,
    "equationCaptionNumberingChoice": null,
    "equationReferencesUnresolved": null,
    "insertionBoundaryUncertified": null,
    "notePatchesOverlap": null,
    "noteRangeStale": null,
    "noteSyntaxCheckFailed": null,
    "captionOriginStale": null,
    "captionPositionInvalid": null,
    "captionSlotUnavailable": null,
    "captionComputed": null,
    "captionNumberingInvalid": null,
    "numberingPatternInvalid": null,
    "argumentDynamic": null,
    "argumentDuplicate": null,
    "argumentBoundaryUnavailable": null,
    "frozenCompilationFailed": null
  },
  "error.engine.reason": {
    "syntaxInvalid": null,
    "showRuleUnverified": null,
    "headingLevelRule": null,
    "libraryStyleUnverified": null,
    "numberingHeaderUnverified": null,
    "standardBindingUnverified": null,
    "numberingRuleCustom": null,
    "endnotesFrozenModuleRequired": null,
    "entryAmbiguous": null,
    "slotAmbiguous": null,
    "valueComputedOrUnsupported": null,
    "equationOriginUnverified": null,
    "referenceArgumentsComplex": null,
    "referenceKindProofRequired": null,
    "referenceOriginDynamic": null,
    "referenceTargetComputed": null,
    "noteBindingUnverified": null,
    "noteBodyComputed": null,
    "citationBindingUnverified": null,
    "citationBudget": null,
    "nativeOriginNonuniqueOrUndisplayed": null
  },
  "engine.render": {
    "displayTreeBudget": null
  },
  "error.engine.render": {
    "endnotesModuleUncertified": null,
    "endnotesRoleAmbiguous": null,
    "nonSolidTextPaint": null,
    "tableStrokeUnsupported": null,
    "nonSolidTableFill": null,
    "dynamicListMarker": null,
    "htmlElementUnsupported": {
      "tag": "text"
    }
  },
  "error.engine.paged": {
    "pageBudget": null,
    "pdfBudget": null
  },
  "error.engine.tableClipboard": {
    "rowNotRectangular": {
      "row": "integer"
    },
    "tableClipboardByteBudget": null,
    "tableClipboardNulUnsupported": null,
    "tableClipboardQuotesInvalid": null,
    "tableClipboardQuoteUnterminated": null,
    "tableClipboardCellBudget": null
  },
  "error.engine.embeddedQuery": {
    "syntaxIncomplete": null,
    "declarationUncertified": null
  },
  "error.engine.tableEditor": {
    "originUnverified": null,
    "cellDynamic": null,
    "cellExplicitRequired": null,
    "cellBodyPositionalRequired": null,
    "cellDuplicateArgument": null,
    "rowspanDynamic": null,
    "colspanDynamic": null,
    "cellArgumentUnsupported": null,
    "cellBodyGeneratedOrDuplicate": null,
    "cellBodyUniqueRequired": null,
    "cellOriginOutside": null,
    "commentsOrRulesUnlocatable": null,
    "namedArgumentsAfterCells": null,
    "argumentDuplicate": null,
    "columnsPositiveIntegerRequired": null,
    "dynamicFormatUnsortable": null,
    "headerExplicitRequired": null,
    "headerDynamic": null,
    "headerArgumentsUnsupported": null,
    "headerEmpty": null,
    "cellsGenerated": null,
    "columnsMissing": null,
    "cellsBoundedRequired": null,
    "headerRowIncomplete": null,
    "tableEmpty": null,
    "tableBudget": null,
    "spanCrossesRow": null,
    "spansOverlap": null,
    "rectangleIncomplete": null,
    "selectionOutside": null,
    "selectionSplitsMergedCell": null,
    "targetSpanOutside": null,
    "targetSpansOverlap": null,
    "mergedCellCrossesHeader": null,
    "targetSlotsUncovered": null,
    "insertionOutside": null,
    "insertionSplitsMergedCell": null,
    "deletionInvalid": null,
    "deletionSplitsMergedCell": null,
    "movementOutside": null,
    "movementSplitsMergedCell": null,
    "movementChangesHeader": null,
    "pasteTargetInvalid": null,
    "pasteBudget": null,
    "pasteExpansionRequired": null,
    "clipboardTextBudget": null,
    "clipboardSpanOutside": null,
    "clipboardHeaderIncompatible": null,
    "clipboardSpansOverlap": null,
    "clipboardRectangleIncomplete": null,
    "pasteMergesFormats": null,
    "clipboardHeaderOutside": null,
    "clipboardTopologyUnsupported": null,
    "tableNotCurrent": null,
    "tableSourceStale": null,
    "pasteTargetOutside": null,
    "mergeCrossesHeader": null,
    "selectionEmpty": null,
    "mergeFormatsDiffer": null,
    "splitOriginRequired": null,
    "headerWholeRowRequired": null,
    "headerOutside": null,
    "transposeHeaderUnsupported": null,
    "transposeStylesUnsupported": null,
    "targetTopologyUnsupported": null
  },
  "error.api.builtinModule": {
    "originalDistributionMismatch": null,
    "ownerChanged": null,
    "ownerDirectoryMissing": null,
    "wrongResource": null,
    "registrationAmbiguous": null,
    "acceptedVersionMissing": null,
    "originalBytesDiffer": null,
    "unownedLocationOccupied": null,
    "sourceBudget": null,
    "sourceEncoding": null,
    "outsideLibrary": null,
    "absenceUnproved": null,
    "locationOccupied": null,
    "operationOwnerMismatch": null,
    "originalLookupRequired": null,
    "wrongImportPlan": null
  },
  "error.api.export": {
    "sessionUnavailable": null,
    "invalidConversionRequestId": null,
    "cancelBudget": null,
    "persistentConversionDirectoryMissing": null,
    "conversionStillRunning": null,
    "conversionDirectoryMissing": null,
    "originalRequestPreservationFailed": null,
    "requestFreezeFailed": null,
    "originalRequestIncomplete": null,
    "originalRequestUnreadable": null,
    "originalRequestRecordIncomplete": null,
    "conversionRequestReuse": null,
    "originalConversionRequestPreservationFailed": null,
    "originalDocxStageChanged": null,
    "frozenQueryExpired": null,
    "frozenQueryAlreadyBound": null,
    "originalQueryOutputExpired": null,
    "queryLibraryMismatch": null,
    "uploadBudget": null,
    "uploadEncoding": null,
    "templateInspectionIncomplete": null,
    "outputRequestMissing": null,
    "invalidRequestOrSourceLength": null,
    "unknownStylePolicy": null,
    "originalOutputExpired": null,
    "outputRequestReuse": null,
    "cacheBudget": null,
    "originalSessionUnavailable": null,
    "outputExpired": null,
    "outputNotGenerated": null,
    "lossConfirmationRequired": null,
    "confirmationRequired": null,
    "generatedFileMissing": null,
    "invalidDownloadRange": null,
    "invalidContentType": null,
    "importFormatRequired": null,
    "invalidImportOperationId": null,
    "importLibraryMismatch": null,
    "importDoesNotUseExternalBackend": null,
    "captionPairingNeedsExactWord": null,
    "exactDocxIntermediateMissing": null,
    "wrongImportOperation": null,
    "importLossConfirmationRequired": null,
    "wordAnalysisIncomplete": null,
    "bibliographyProposalIncomplete": null,
    "interruptedExternalConversion": null,
    "interruptedGeneration": null,
    "cancellationRequested": null,
    "generatedFileBudget": null,
    "previewBudget": null,
    "frozenQueryPreview": null,
    "frozenQueryCacheBudget": null
  },
  "error.api.exportConversion": {
    "templateBudget": null,
    "templateEncoding": null,
    "officeTemplateUnsupported": null,
    "sourceOutsideFrozenRoot": null,
    "reviewModeRequired": null,
    "frozenSchemaUnavailable": null,
    "ordinaryFileHasNoReview": null,
    "libraryCannotFallBackToOrdinary": null,
    "libraryAdmissionRequired": null,
    "citationsNeedManagedCut": null,
    "reviewSourceMissing": null,
    "savedReviewSourceRequired": null,
    "noteDirectoryMissing": null,
    "externalBackendUnused": null,
    "embeddedQueryFormat": null,
    "templateOrBindingsUnsupported": null,
    "bindingsRequireTemplate": null,
    "invalidFrozenHtmlContract": null,
    "frozenQueryContractUnreadable": null,
    "conversionIncomplete": null,
    "unknownFormat": null,
    "invalidFrozenPagedContract": null,
    "saveCurrentDraftBeforeNativeExport": null,
    "saveOtherDraftBeforeNativeExport": null,
    "citationOwnerAmbiguous": null,
    "frozenSchemaEncoding": null,
    "savedWorkTypeUnavailable": null,
    "savedPublicationUnavailable": null,
    "fieldBindingMissingField": null,
    "literalBindingMissingText": null,
    "unsupportedCellBinding": null,
    "literalMissing": null,
    "fieldMissing": null,
    "queryBindingMissingResult": null,
    "querySelectionNotBound": null,
    "queryRegionNeedsFrozenResult": null,
    "unknownBibliographyFormat": null,
    "externalArtifactMissing": null,
    "pdfFileMissing": null,
    "savedCitationOwnerEncoding": null,
    "workOutsideSavedCut": null,
    "savedWorkAmbiguous": null,
    "savedWorkEncoding": null,
    "draftProjectionUnavailable": null,
    "uniqueTitleUnavailable": null,
    "queryTableBudget": null,
    "queryColumnMismatch": null,
    "frozenHtmlBodyMissing": null,
    "qualifiedFieldsUnavailable": null,
    "draftOwnerMismatch": null,
    "workDeclarationRequired": null,
    "workIdentityMissing": null,
    "workLibraryRequired": null,
    "publicationUnavailable": null,
    "pdfCompileFailed": null,
    "fieldNotUnique": {
      "name": "text"
    },
    "cellEncodingFailed": null,
    "unknownDocxBinding": {
      "kind": "text"
    },
    "originalFrozenStageRecovered": null,
    "nativeSourceSummary": null,
    "queryOutsideFormatScope": null,
    "queryOutsideFormat": null,
    "pdfSummary": {
      "pages": "integer"
    },
    "nativePackageNotRecoveryBackup": null,
    "wholeLibraryScope": null,
    "nativePackageSummary": {
      "files": "integer"
    },
    "docxQueryStructure": null,
    "queryIncomplete": null,
    "embeddedBodyNotSelected": null,
    "docxFieldStructure": null,
    "xlsxSourceStyleUnmapped": null,
    "bibliographySummary": {
      "works": "integer"
    },
    "unsupportedContentControl": null,
    "xlsxAnchorDescription": {
      "name": "text",
      "sheet": "text",
      "columns": "integer",
      "capacity": "integer"
    },
    "unknownFieldPreserved": {
      "source": "text"
    },
    "completeFrozenRowsPreview": null,
    "selectedTemplateFieldsPreview": null,
    "reviewSuggestionAppendix": {
      "state": "text",
      "replacement": "text"
    },
    "reviewSuggestionCommentOnly": null,
    "reviewSuggestionDowngrade": null,
    "dataSheetName": null
  },
  "error.api.writing": {
    "editorSessionTemporarilyUnavailable": null,
    "documentSessionUnavailable": null,
    "editorSessionUnavailable": null,
    "styleLibraryMismatch": null,
    "libraryOrNoteRequired": null,
    "separateStyleProposalsRequired": null,
    "styleEditIncomplete": null,
    "styleSyntaxInvalid": null,
    "styleChangeMissing": null,
    "compilationSessionUnavailable": null,
    "committedStyleStateUnavailable": null,
    "styleOutsideLibrary": null,
    "editorBasisExpired": null,
    "editSourceBudget": null,
    "sourceHashMismatch": null,
    "editorMappingIncomplete": null,
    "endnotesSourceMissing": null,
    "editIncomplete": null,
    "draftOutsideLibrary": null,
    "stylePlanLibraryMismatch": null,
    "styleConfigurationObjectRequired": null,
    "styleBooleanRequired": null,
    "enabledStyleModuleRequired": null,
    "ordinaryProfileChanged": null,
    "noteDirectoryMissing": null,
    "ownedEndnotesModuleRequired": null,
    "moduleChangedDuringCapture": null,
    "defaultStyleNotInstalled": null,
    "styleSourceSyntaxWarning": null,
    "customStyleControlWarning": null,
    "stylePlanChange": {
      "action": "text",
      "path": "text",
      "bytes": "integer"
    }
  },
  "error.api.hosted": {
    "contentUnavailable": null,
    "authenticationExpired": null,
    "userBudget": null,
    "importBackupNeedsSeparatePermission": null,
    "navigationTargetPermission": null,
    "wholeLibraryOutputPermission": null,
    "structureTargetPermission": null,
    "resourceCollectionPermission": null,
    "resourcePermission": null,
    "configurationWriteNeedsRead": null,
    "directoryScopePermission": null,
    "providerPermissionIds": null,
    "syncPairingRequired": null,
    "invalidUserOrTokenDigest": null,
    "legacyDownloadNeedsExport": null,
    "trashReadOnlyPermissions": null,
    "definitionHistoryNeedsRead": null,
    "officeImportPermission": null,
    "reviewWritePermission": null,
    "fieldPermissionIds": null,
    "resourceGrantPermission": null,
    "sessionExpiredWithDraft": null,
    "sessionUnavailable": null,
    "openSessionBudget": null,
    "serviceUnavailable": null,
    "serviceIncomplete": null,
    "originDenied": null,
    "sessionExpired": null,
    "searchTermBudget": null,
    "previewSourceBudget": null,
    "previewBusy": null,
    "previewIncomplete": null,
    "downloadCountBudget": null,
    "downloadByteBudget": null,
    "policyGenerationConflict": null,
    "policyGenerationExhausted": null,
    "policyEncodingFailed": null,
    "currentBasisChanged": null,
    "operationContentConflict": null,
    "stableIdentityRequired": null,
    "originalHistoryUnavailable": null,
    "installedLibraryRuleRequired": null,
    "fileOperationIncomplete": null,
    "draftRebased": null,
    "authorizedPreviewUnavailable": null,
    "requiredFieldMissing": {
      "field": "text"
    }
  },
  "error.api.media": {
    "metadataReadIncomplete": null,
    "resourceNotRegistered": null,
    "resourceVersionChanged": null,
    "notePreviewBasisChanged": null,
    "previewOwnerMissing": null,
    "queryPreviewBasisChanged": null,
    "previewManifestChanged": null,
    "previewObjectChanged": null,
    "thumbnailVersionChanged": null,
    "thumbnailBytesUnavailable": null,
    "resourceBytesUnavailable": null,
    "importBudget": null,
    "uploadBase64Invalid": null,
    "imageFormatUnsupported": null,
    "imageDecodeUnavailable": null,
    "imageOrientationInvalid": null,
    "imageTransformUnsupported": null,
    "imageBytesUndecodable": null,
    "formatReaderUnavailable": null,
    "pdfStructuralProfileUnsupported": null,
    "pdfUnreadable": null,
    "pdfEncrypted": null,
    "pdfPageBudget": null,
    "pdfInheritanceCycle": null,
    "pdfPageDictionaryInvalid": null,
    "pdfPageReferenceInvalid": null,
    "pdfMediaBoxMissing": null,
    "pdfMediaBoxNotRectangle": null,
    "pdfRectangleInvalid": null,
    "pdfRectangleNotNumeric": null,
    "pdfPageSizeInvalid": null,
    "pdfCropUnsupported": null,
    "pdfUserUnitUnsupported": null,
    "pdfRotationInvalid": null,
    "wavHeaderIncomplete": null,
    "wavLengthMismatch": null,
    "wavChunkHeaderIncomplete": null,
    "wavChunkLengthOverflow": null,
    "wavChunkOutsideBytes": null,
    "wavFormatAmbiguous": null,
    "wavDataAmbiguous": null,
    "wavFormatMissing": null,
    "wavDataMissing": null,
    "wavFormatIncomplete": null,
    "wavTimebaseOverflow": null,
    "wavSamplingUnsupported": null,
    "wavAudioEmpty": null,
    "mp4ChunkHeaderInvalid": null,
    "mp4ExtendedHeaderIncomplete": null,
    "mp4LengthOutOfRange": null,
    "mp4ChunkOutsideBytes": null,
    "mp4FieldIncomplete": null,
    "mp4SampleBudget": null,
    "mp4CompositionOffsetUnsupported": null,
    "mp4SampleSizeTableInvalid": null,
    "mp4ChunkOffsetsAmbiguous": null,
    "mp4ChunkOffsetsInvalid": null,
    "mp4ExtendedOffsetsInvalid": null,
    "mp4SampleChunksInvalid": null,
    "mp4SampleChunksDiscontinuous": null,
    "mp4FirstChunkMissing": null,
    "mp4ChunksExceedSamples": null,
    "mp4MediaSampleEmpty": null,
    "mp4SampleRangeOverflow": null,
    "mp4SamplesOutsideMedia": null,
    "mp4SampleTimelineIncomplete": null,
    "mp4FragmentedUnsupported": null,
    "mp4MediaDataMissing": null,
    "mp4EditedTimelineUnsupported": null,
    "mp4TrackTypeIncomplete": null,
    "mp4TimeHeaderVersionInvalid": null,
    "mp4TimeRangeInvalid": null,
    "mp4ExternalSourcesUnsupported": null,
    "mp4DataReferenceInvalid": null,
    "mp4MediaMustBeInternal": null,
    "mp4SampleTimelineInvalid": null,
    "mp4SampleTimeInvalid": null,
    "mp4SampleCountOverflow": null,
    "mp4SampleTimeOverflow": null,
    "mp4TimeHeaderMismatch": null,
    "mp4SampleCountsMismatch": null,
    "mp4MultipleFormatsUnsupported": null,
    "mp4SampleDescriptionInvalid": null,
    "mp4SampleDescriptionAmbiguous": null,
    "mp4SampleReferenceAmbiguous": null,
    "mp4VideoFormatUnsupported": null,
    "mp4VideoDimensionsEmpty": null,
    "mp4TrackHeaderVersionInvalid": null,
    "mp4VideoTransformUnsupported": null,
    "mp4VideoCropUnsupported": null,
    "mp4PixelAspectUnsupported": null,
    "mp4MultipleVideoTracksUnsupported": null,
    "mp4AudioFormatUnsupported": null,
    "mp4MultipleAudioTracksUnsupported": null,
    "mp4SupportedTrackMissing": null,
    "resourceAdmissionPending": {
      "path": "text"
    },
    "thumbnailUnavailable": null,
    "mp4BoxNotUnique": {
      "boxKind": "text"
    }
  },
  "error.api.processing": {
    "sessionLibraryMismatch": null,
    "libraryRequired": null,
    "settingsObjectVersion": null,
    "settingsEncoding": null,
    "invalidDefaultsOrVocabulary": null,
    "originalSettingsBudget": null,
    "originalSettingsJson": null,
    "originalSettingsVersion": null,
    "changedSettingsEncoding": null,
    "changedSettingsBudget": null,
    "settingsUtf8": null,
    "settingsJson": null,
    "originalProcessingEncoding": null,
    "originalLookupRequired": null,
    "operationPlanMismatch": null,
    "sharedDefaultsPlan": null
  },
  "error.api.recognition": {
    "originalBasisChanged": null,
    "runtimeUnavailable": null,
    "jobStorageUnavailable": null,
    "invalidOperationId": null,
    "jobUnavailable": null,
    "parallelBudget": null,
    "inputBudget": null,
    "inputEncoding": null,
    "inputLength": null,
    "invalidFormatOrSettings": null,
    "invalidPurposeOrSettings": null,
    "docxSchemeUnsupported": null,
    "retainedJobCountBudget": null,
    "retainedByteBudget": null,
    "previewParallelBudget": null,
    "pagePreviewUnavailable": null,
    "localTargetCannotBeHosted": null,
    "targetOutsideLibrary": null,
    "fieldsUnavailable": null,
    "textExtractionUnavailable": null,
    "originalPlanUnavailable": null,
    "originalSettingsExpired": null,
    "mainlandOfficialDocumentTitle": null,
    "mainlandInvoiceTitle": null,
    "nativeImportPlan": null,
    "ownerClosing": null
  },
  "error.api.remoteSync": {
    "serverAddressRequired": null,
    "secureRootAddressRequired": null,
    "invalidCredential": null,
    "clientInitializationFailed": null,
    "invalidServerAddress": null,
    "connectionIncomplete": null,
    "responseBudget": null,
    "responseInterrupted": null,
    "invalidResponse": null,
    "pairingMismatch": null,
    "invalidTransferId": null,
    "stateUnavailable": null,
    "transferRequestReuse": null,
    "transferAlreadyRunning": null,
    "retainedTransferBudget": null,
    "transferStopped": null,
    "originalTransferMissing": null,
    "localPairingRequired": null,
    "localPairingMismatch": null,
    "localTransferBudget": null,
    "invalidUploadProgress": null,
    "uploadTicketMissing": null,
    "chunkNotAcknowledged": null,
    "remotePairingOrBudgetMismatch": null,
    "catalogPageDiscontinuous": null,
    "catalogIncomplete": null,
    "recordLengthMismatch": null,
    "chunkEncoding": null,
    "chunkMismatch": null,
    "remoteRejected": {
      "status": "integer"
    },
    "pairingAndFreezing": null,
    "transferComplete": null,
    "transferTimedOut": null,
    "stopping": null,
    "recordAcknowledged": null,
    "recordRetained": null,
    "transferEncodingFailed": null,
    "transferFailed": null,
    "transferRecordUnavailable": null,
    "ownerClosing": null
  },
  "error.api.hostEnvironment": {
    "dataAnchorMissing": {
      "name": "text"
    },
    "dataAnchorNotAbsolute": {
      "name": "text"
    },
    "dataDirectoryUnsupported": null,
    "persistentDataDirectoryRequired": null,
    "dataDirectoryResolutionFailed": {
      "path": "text"
    },
    "browserConfirmationMissing": null,
    "browserHandoffStillUnconfirmed": null,
    "browserInitializationFailed": {
      "hresult": "text"
    },
    "browserLauncherUnsupported": null,
    "browserHandoffTimedOut": null,
    "browserLauncherRejected": null
  },
  "error.api.hostedConfiguration": {
    "invalidDeployment": null,
    "invalidStyleInputs": null,
    "invalidConfiguredResource": null,
    "invalidConfiguredDependency": null,
    "invalidOwnedResource": null,
    "invalidDirectoryScope": null,
    "syncPairingMismatch": null,
    "deploymentMismatch": null,
    "policyGenerationExhausted": null,
    "persistedPairingMismatch": null,
    "explicitOriginRequired": null,
    "secureOriginRequired": null,
    "invalidOrigin": null
  },
  "error.api.hostedHistoryApi": {
    "savedSourceReadable": null,
    "savedSourceUnreadable": null,
    "sourceOnlyPreview": null,
    "retainedHistoryBoundary": null,
    "externalBasisWarning": null,
    "committedDraftProtectionWarning": null,
    "explicitDraftChoiceRequired": null,
    "restoreInputFreezeFailed": null,
    "restoreBasisUnavailable": null
  },
  "error.api.hostedBuiltinModule": {
    "originalModuleBasisChanged": null,
    "moduleDependencyUnavailable": null,
    "moduleNameConflict": null,
    "bundledModuleRequired": null
  },
  "error.api.hostedCitations": {
    "citationBasisChanged": null,
    "generatedInputNameConflict": null,
    "citationCountLimit": null,
    "citationInputBudget": null,
    "publicationFieldsUnavailable": null,
    "duplicateCitationSelection": null,
    "offlineInputResourceConflict": null,
    "staticWorkDeclarationRequired": null,
    "generatedBibliographyOccupied": null,
    "citationPreviewBusy": null,
    "citationCatalogBudget": null,
    "citationCompileBusy": null,
    "renameQualificationUnavailable": null,
    "insertionPositionRequired": null,
    "sourceRangeRequired": null,
    "unknownCitationForm": null,
    "referenceNumberUnavailable": null,
    "nativeReferenceTargetUnavailable": null,
    "uniqueExecutionOriginRequired": null,
    "unknownCrossReferenceForm": null,
    "objectRangeRequired": null,
    "uniqueNativeObjectRequired": null,
    "labelledReferenceFormUnsupported": null,
    "unknownCitationOperation": null,
    "bibliographyCatalogBudget": null,
    "boundedAsciiCitationKeyRequired": null,
    "bibliographyDeclarationUneditable": null,
    "citationKeyExists": null,
    "staticDeclarationProposalUnavailable": null,
    "publicationFieldsRequired": null,
    "renameCoverageUnproven": null,
    "nativeLinkEditScope": null,
    "displayEvidenceScope": null
  },
  "error.api.hostedContentImport": {
    "importMemberBudget": null,
    "authorizedImportMemberBudget": null,
    "collectionCatalogBudget": null,
    "importBasisChanged": null,
    "nativePackageInvalid": null,
    "importOriginalSizeLimit": null,
    "importOriginalEncodingInvalid": null,
    "importOriginalSizeRange": null,
    "bibliographyOriginalUnqualified": null,
    "importProposalUnqualified": null,
    "proposalNotReady": null,
    "planSummary": null
  },
  "error.api.hostedDefinition": {
    "definitionBasisUnavailable": null,
    "canonicalOperationIdRequired": null,
    "definitionProposalBudget": null,
    "nativeDraftProposalUnavailable": null,
    "definitionProposalCountLimit": null
  },
  "error.api.hostedEditor": {
    "editorMappingIncomplete": null,
    "previewBusy": null,
    "editProposalIncomplete": null,
    "nativeEditUnsupported": null,
    "authorizedDependenciesChanged": null,
    "authorizedPreviewUnavailable": null,
    "proposalPreviewFailed": null,
    "authorizedCompilationFailed": null
  },
  "error.api.hostedEmbeddedQuery": {
    "nativeQueryBasisUnavailable": null,
    "queryOriginCheckIncomplete": null,
    "singleQueryProposalRequired": null,
    "definitionReadRequired": null
  },
  "error.api.hostedFields": {
    "originalQueryExpired": null,
    "frozenQueryCacheBudget": null,
    "fieldBasisChanged": null,
    "fieldQualificationUnavailable": null,
    "fieldOperationUnresolved": null,
    "fieldBasisCapacity": null,
    "tagStructureChanged": null
  },
  "error.api.hostedInputs": {
    "inputBasisChanged": null,
    "inputBasisBudget": null
  },
  "error.api.hostedKnowledgeLinks": {
    "linkBasisChanged": null,
    "hostedAbsolutePathUnavailable": null,
    "linkDictionaryBasisBudget": null,
    "linkResultBudget": null,
    "linkAddressKindRequired": null,
    "conversionUnavailable": null
  },
  "error.api.hostedLibrary": {
    "libraryBasisChanged": null,
    "libraryBasisCapacity": null,
    "configurationSourceBudget": null,
    "schemaInvalid": null,
    "libraryRulesInvalid": null,
    "librarySettingsObjectRequired": null,
    "separateSourceAndControlProposals": null,
    "styleControlEditUnsupported": null,
    "styleSourceInvalid": null,
    "configurationRawJsonRequired": null,
    "configurationSourceRequired": null,
    "configurationPreviewBudget": null,
    "compileBibliographyBudget": null,
    "compileOriginalBasisBudget": null,
    "compileBodyInputBudget": null,
    "compileEnvironmentBudget": null,
    "compileEnvironmentInputRetained": null,
    "originalOperationUnavailable": null,
    "schemaRoleTitle": null,
    "settingsRoleTitle": null,
    "rulesRoleTitle": null,
    "styleRoleTitle": null,
    "styleSyntaxWarning": null,
    "configurationPlanSummary": null
  },
  "error.api.hostedMedia": {
    "resourceBasisChanged": null,
    "resourceDeliveryExpired": null,
    "resourceDeliveryBudget": null,
    "resourceTargetBasisBudget": null,
    "resourceDeliveryCacheBudget": null,
    "resourceCatalogBudget": null,
    "resourceOffsetInvalid": null,
    "stableResourceReferenceRequired": null,
    "resourceResolutionBudget": null,
    "originalRetained": null
  },
  "error.api.hostedNavigation": {
    "stableFragmentInvalid": null,
    "stableLinkLengthBudget": null,
    "stableLinkFragmentCount": null,
    "stableNoteReferenceRequired": null,
    "labelCompileInputUnavailable": null,
    "labelCompileBasisBudget": null,
    "explicitLabelFragmentRequired": null
  },
  "error.api.hostedNavigationRegistry": {
    "navigationBasisChanged": null,
    "navigationOriginalUnavailable": null,
    "canonicalOperationIdRequired": null,
    "tagDisplayNameLength": null,
    "tagBasisCapacity": null,
    "tagRegistryBudget": null,
    "navigationProposalBudget": null
  },
  "error.api.hostedOffice": {
    "outputBasisChanged": null,
    "outputRequestIdInvalid": null,
    "exactDraftOutputRequired": null,
    "duplicateEmbeddedQueryBinding": null,
    "embeddedQueryResultMismatch": null,
    "fieldOutputInputBudget": null,
    "nativeLibraryPackageBudget": null,
    "nativeOfflineBibliographyBudget": null,
    "nativeBibliographyDeclarationRequired": null,
    "bibliographyOutputBudget": null,
    "officeTemplateSizeLimit": null,
    "officeFileEncodingInvalid": null,
    "officeConversionBusy": null,
    "officeTemplateInvalid": null,
    "officeOutputRequestInvalid": null,
    "templateSlotBindingInvalid": null,
    "docxQuerySlotRequired": null,
    "savedBodyRequiredForReviewOutput": null,
    "officeInputBudget": null,
    "annotationOutputBudget": null,
    "officeArtifactBudget": null,
    "legacyOutputUuidRequired": null,
    "durableConversionDirectoryRequired": null,
    "outputRequestInputConflict": null,
    "officeArtifactCacheCapacity": null,
    "exactArtifactConfirmationRequired": null,
    "artifactDownloadOffsetInvalid": null,
    "resultUnknown": null
  },
  "error.api.hostedOfficeImport": {
    "wordImportBasisChanged": null,
    "wordOriginalSizeLimit": null,
    "wordOriginalEncodingInvalid": null,
    "wordOriginalSizeRange": null,
    "externalImportUnresolved": null,
    "externalImportDirectoryRequired": null,
    "importRequestInputConflict": null,
    "wordImportRequestInvalid": null,
    "docxExternalConverterUnused": null,
    "captionOptionsBudget": null,
    "externalImportCapacity": null,
    "externalImportResultUnconfirmed": null,
    "captionAnalysisDocxRequired": null,
    "wordOriginalAnalysisUnavailable": null,
    "originalImportIdInvalid": null,
    "originalOperationUnavailable": null,
    "planSummary": null
  },
  "error.api.hostedOwnerBackup": {
    "backupBasisChanged": null,
    "backupResultUnqualified": null,
    "backupRequestIdInvalid": null,
    "backupDeliveryCacheCapacity": null,
    "backupDeliveryEncodingFailed": null,
    "backupDownloadOffsetInvalid": null,
    "recoveryMaterialsSummary": null
  },
  "error.api.hostedQuery": {
    "queryFrozenInputBudget": null,
    "queryDefinitionBasisChanged": null,
    "queryUnavailable": null,
    "existingRulesRequired": null,
    "nativeProductUnavailable": null,
    "projectedResultUnresolved": null,
    "productNotSelected": null
  },
  "error.api.hostedQueryProviders": {
    "providerFingerprintRequired": null
  },
  "error.api.hostedQueryScopes": {
    "existingRulesConfigurationRequired": null
  },
  "error.api.hostedResourceCollections": {
    "collectionBasisChanged": null,
    "collectionReadBudget": null,
    "expandedInputCountLimit": null,
    "collectionInputBudget": null,
    "explicitExpandedInputCountLimit": null,
    "resourceOriginalSizeLimit": null,
    "resourceOriginalEncodingInvalid": null,
    "resourceFilenameInvalid": null,
    "resourceImportBasisBudget": null,
    "importPlanSummary": null
  },
  "error.api.hostedReview": {
    "reviewBasisChanged": null,
    "reviewOperationUnresolved": null,
    "reviewTargetUnsupported": null,
    "unknownReviewOperation": null,
    "annotationAssetMismatch": null,
    "reviewReadBudget": null,
    "reviewBasisCapacity": null,
    "reviewBasisCacheBudget": null,
    "proofreadCompileUnavailable": null,
    "exactBodyTreeRequired": null,
    "proofreadIncomplete": null,
    "proofreadResultCapacity": null,
    "proofreadBasisBudget": null,
    "selectionSplitsUtf16": null,
    "selectionOutsideSavedBody": null,
    "exactUtf16SelectionRequired": null,
    "selectionRangeInvalid": null,
    "writableBodyInsertionRequired": null,
    "reviewTargetKindUnsupported": null,
    "unknownReviewPurpose": null,
    "mediaSuggestionUnsupported": null,
    "textSuggestionRangeRequired": null,
    "originalDiscussionMissing": null,
    "explicitDiscussionStateRequired": null,
    "textSuggestionMediaReattachUnsupported": null,
    "proofreadOptionsInvalid": null,
    "exactProofreadResultsRequired": null,
    "proofreadSelectionCount": null,
    "proofreadSourceRangeUnavailable": null,
    "reviewSaveBudget": null,
    "annotationDocumentReadOnly": null,
    "annotationLocaleRequired": null,
    "saveSelectedAnnotationChanges": null,
    "saveAcceptedSuggestionTogether": null,
    "saveVerifiedProofreadAnnotations": null
  },
  "error.api.hostedStructure": {
    "structureBasisChanged": null,
    "structureRulesRequired": null,
    "structureOperationUnresolved": null,
    "unknownStructureOperation": null,
    "fixedDestinationSlotRequired": null,
    "configurationSourceObjectRequired": null,
    "explicitReferenceInputsInvalid": null,
    "explicitReferencesUnused": null,
    "structureInputsMismatch": null,
    "createdBodyTitleBudget": null,
    "textEncodingUnsupported": null,
    "createdMarkupUnsupported": null,
    "bodyModeInvalid": null,
    "createdTypesFieldsBudget": null,
    "typeCombinationUnavailable": null,
    "exactCreatedFieldIdRequired": null,
    "createdFieldDependenciesUnavailable": null,
    "createdContextConstraintsUnavailable": null,
    "relationTargetQualificationRequired": null,
    "typeCreationFormBudget": null,
    "templateBasisBudget": null,
    "structureRequestBudget": null,
    "explicitReferenceInputBudget": null,
    "originalTrashIdRequired": null,
    "wholeTreeBasisBudget": null,
    "renameDestinationSlotInvalid": null,
    "moveNameMustRemain": null,
    "templateParameterMismatch": null,
    "templateParametersUnavailable": null,
    "structureProtectionBudget": null,
    "titleEncodingUnsupported": null,
    "planSummary": null,
    "nativeNoteTemplateTitle": null
  },
  "error.api.hostedSyncTransport": {
    "syncDownloadCapacity": null,
    "syncRecordEncodingFailed": null,
    "syncDownloadBudget": null,
    "syncRecordMetadataInvalid": null,
    "syncRecordLengthConflict": null,
    "syncUploadBudget": null,
    "syncChunkBudget": null,
    "syncChunkEncodingInvalid": null,
    "syncChunkPositionInvalid": null,
    "syncDuplicateChunkConflict": null,
    "recordRejected": {
      "code": "text"
    }
  },
  "output.hostedOffice": {
    "notRecoveryBackup": null,
    "nativeLibrarySummary": {
      "fileCount": "integer"
    },
    "bibliographySummary": null,
    "pdfSummary": {
      "pageCount": "integer"
    }
  },
  "operation.hostedOfficeImport": {
    "cancelRequested": null
  },
  "error.api.legacyOffice": {
    "canonicalV4OperationRequired": null,
    "conversionScopeInvalid": null,
    "adapterAbsolutePathRequired": null,
    "adapterConfigReadFailed": null,
    "adapterConfigFileInvalid": null,
    "adapterConfigInvalid": null,
    "adapterDeclarationInvalid": null,
    "nativeWpsDeclarationRequired": null,
    "libreOfficeWpsUnsupported": null,
    "independentProfileAvailable": null,
    "libreOfficeFiltersUnavailable": null,
    "nativeWpsValidatorUnavailable": null,
    "configuredAdapterAvailable": null,
    "configuredDirectionUnavailable": null,
    "inputSizeRange": null,
    "docInputInvalid": null,
    "docxIntermediateInvalid": null,
    "wpsRenamedDocx": null,
    "wpsRenamedDoc": null,
    "nativeWpsUnverified": null,
    "preservationCreateFailed": null,
    "preservationWriteFailed": null,
    "bodyPreservationUnverified": null,
    "imagePreservationUnverified": null,
    "formulaPreservationUnverified": null,
    "commentPreservationUnverified": null,
    "replyPreservationUnverified": null,
    "resolvedStateUnverified": null,
    "revisionPreservationUnverified": null,
    "profileCreateFailed": null,
    "conversionReceiptEncodingFailed": null,
    "originalRecordIncomplete": null,
    "originalRecordInvalid": null,
    "originalRecordReadFailed": null,
    "originalRecordDecodeFailed": null,
    "originalArtifactUnavailable": null,
    "originalArtifactBoundaryChanged": null,
    "originalArtifactReadFailed": null,
    "originalArtifactChanged": null,
    "originalConversionPending": null,
    "canonicalOperationRequired": null,
    "recoveryRootAbsoluteRequired": null,
    "recoveryRootCreateFailed": null,
    "recoveryRootInvalid": null,
    "recoveryRootUnavailable": null,
    "originalRequestNotRegistered": null,
    "operationRecoveryCreateFailed": null,
    "operationRecoveryReadFailed": null,
    "operationRecoveryBoundaryChanged": null,
    "operationInputConflict": null,
    "originalReceiptInputMismatch": null,
    "originalWorkspaceUnavailable": null,
    "originalWorkspaceOutsideBoundary": null,
    "originalBytesMismatch": null,
    "originalSuccessArtifactMismatch": null,
    "originalInputEncodingFailed": null,
    "completionEncodingFailed": null,
    "completionPersistenceFailed": null,
    "workRootAbsoluteRequired": null,
    "workRootCreateFailed": null,
    "workRootQualificationFailed": null,
    "independentWorkspaceCreateFailed": null,
    "cancelledBeforeStart": null,
    "outputDirectoryCreateFailed": null,
    "libreOfficeNativeWpsUnsupported": null,
    "libreOfficeMissing": null,
    "libreOfficeVersionUnavailable": null,
    "writerFiltersUnavailable": null,
    "observedCommentMinutePrecision": null,
    "observedRepliesFlattened": null,
    "observedResolvedStateLost": null,
    "observedRevisionMinutePrecision": null,
    "profileUrlInvalid": null,
    "configuredWpsNotStarted": null,
    "nativeConverterNotConfigured": null,
    "detectedBackendRequired": null,
    "conversionLogCreateFailed": null,
    "conversionDiagnosticCreateFailed": null,
    "conversionCancelled": null,
    "conversionTimeout": null,
    "conversionProcessUnknown": null,
    "conversionFailed": null,
    "lateOutputWithheld": null,
    "conversionStartFailed": null,
    "converterChangedInput": null,
    "generatedWithUnverifiedLosses": null,
    "outputMissing": null,
    "outputFileInvalid": null,
    "outputBoundaryUnavailable": null,
    "outputWorkspaceUnavailable": null,
    "outputOutsideWorkspace": null,
    "outputReadFailed": null,
    "outputFormatMismatch": null,
    "executionPathBudget": {
      "limit": "integer"
    },
    "completionIncomplete": {
      "code": "text"
    },
    "diagnosticReadFailed": null,
    "diagnosticNotUtf8": null
  },
  "error.api.knowledge": {
    "ordinaryNativeSession": null,
    "managedLibraryRequired": null,
    "targetSourceEncoding": null,
    "managedNoteSessionRequired": null,
    "exactResourceVersionUnavailable": null,
    "targetAddressUnavailable": null,
    "currentPreviewRequired": null,
    "sharedSuggestionOriginMissing": null,
    "sharedSuggestionVersionChanged": null,
    "sharedSettingsUnavailable": null,
    "sharedSettingsInvalid": null,
    "sharedSuggestionUnavailable": null,
    "localFileUrlUnavailable": null,
    "localFileUrlInvalid": null,
    "noteDirectoryMissing": null,
    "admittedLibraryRequired": null,
    "bodySnapshotMissing": null,
    "fieldFactsMissing": null,
    "noteSourceEncoding": null,
    "noteIdentityUnadmitted": null,
    "indexFactEncodingFailed": null,
    "linkPositionChanged": null,
    "previewSessionUnavailable": null,
    "previewBodyMappingInvalid": null,
    "fieldDefinitionChanged": null,
    "resourceGeometryMismatch": null,
    "resourceVersionUnadmitted": null,
    "wholeResourceVersionRequired": null,
    "resourceGeometryUnavailable": null,
    "pdfPageInvalid": null,
    "pdfPageOutsideResource": null,
    "annotationMediaUnsupported": null,
    "nativeStyleChanged": null,
    "citationCompileBasisMismatch": null,
    "citationDependencyAddressMissing": null,
    "citationDependenciesUnqualified": null,
    "citationDependencyOutsideCut": null,
    "citationDependenciesChanged": null,
    "styleGeneratedCitationRenameUnsupported": null,
    "citationCatalogChanged": null,
    "exactNativeCitationRangeRequired": null,
    "exactCitationFormRequired": null,
    "selectedWorkUnavailable": null,
    "formalPublicationRequired": null,
    "publicationDataUnavailable": null,
    "linkTargetUnavailable": null,
    "explicitLinkTextRequired": null,
    "exactLinkRangeRequired": null,
    "linkOccurrenceChanged": null,
    "linkTargetUnreadable": null,
    "currentTitleUnavailable": null,
    "labelMissingOrDuplicate": null,
    "exactNativeObjectRangeRequired": null,
    "labelledReferenceFormUnsupported": null,
    "unknownNativeCitationOperation": null,
    "savedBodyRequired": null,
    "previewMustFinish": null,
    "referenceNumberUnavailable": null,
    "uniqueNativeOriginUnavailable": null,
    "targetLabelAmbiguous": null,
    "numberedReferenceUnavailable": null,
    "currentCompilationOriginRequired": null,
    "linkDictionaryChanged": null,
    "exactLinkPositionRequired": null,
    "unknownLinkForm": null,
    "previewCandidateUnavailable": null,
    "preparedBodyEncoding": null,
    "selectionOutsideBody": null,
    "persistentSourceVersionRequired": null,
    "nonemptyAnnotationRangeRequired": null,
    "writableBodyInsertionRequired": null,
    "completeSourceElementUnproved": null,
    "mediaEvidenceRequired": null,
    "admittedResourceBytesMissing": null,
    "currentProofreadResultsRequired": null,
    "proofreadSelectionBudget": null,
    "sharedSettingsSnapshotUnavailable": null,
    "proofreadResultsChanged": null,
    "proofreadAuthorRangeUnavailable": null,
    "savedSuggestionRangeRequired": null,
    "originalDiscussionChanged": null,
    "discussionStateRequired": null,
    "suggestionTargetMissing": null,
    "suggestionWriteUnproved": null,
    "suggestionBodyChangeMissing": null,
    "suggestionSidecarChangeMissing": null,
    "unknownAnnotationOperation": null,
    "operationNodeNameMissing": null,
    "movedSessionScopeMismatch": null,
    "exactNativeLinkRequired": null,
    "linkRangeChanged": null,
    "copyLinkRangeOverflow": null,
    "copyLinkResultOutsideRange": null,
    "copyLinkAddressMissing": null,
    "copyLinkTargetMismatch": null,
    "committedReceiptMissing": null,
    "wireDigestInvalid": null,
    "uniqueDraftCompilePositionRequired": null,
    "frozenCompileInputOutsideLibrary": null,
    "frozenInputFactsConflict": null,
    "compileDependencyPositionMissing": null,
    "templateDependencyUnread": null,
    "templateDependencyUnavailable": null,
    "settingsObjectRequired": null,
    "templateRegistryVersionInvalid": null,
    "templateRegistryBudget": null,
    "templateTextParameterRequired": null,
    "templateBooleanParameterRequired": null,
    "templateIntegerStringRequired": null,
    "templateIntegerRange": null,
    "templateNameBudget": null,
    "exactTemplateSlotRequired": null,
    "templateSlotCountLimit": null,
    "unknownTemplateParameterType": null,
    "templateUpdateTargetMissing": null,
    "templateOriginalSourceRequired": null,
    "templateRegistryCapacity": null,
    "unknownNativeTemplate": null,
    "templateParameterRequired": null,
    "templateTextParameterType": null,
    "templateRegistrationMissing": null,
    "templateSourceUnavailable": null,
    "templateInputSlotMismatch": null,
    "templateLibraryStyleChanged": null,
    "templateCoreBasisMissing": null,
    "templatePlanSourceMissing": null,
    "templatePlanSourceEncoding": null,
    "templatePlanOutsideLibrary": null,
    "invalidField": {
      "field": "text"
    },
    "requestIntentJsonInvalid": null,
    "annotationOptionsJsonInvalid": null,
    "originalOperationEffectUncertain": {
      "operationId": "text"
    },
    "templateSettingsJsonInvalid": null,
    "templateRegistrationJsonInvalid": null,
    "resourceIndexBudget": null,
    "nativeTitleQualificationNeeded": {
      "path": "text"
    },
    "nameDictionaryPartial": {
      "path": "text"
    },
    "graphIndexPartial": null,
    "draftOutgoingPartial": null,
    "draftOutgoingSyntaxPartial": null,
    "committedSourceChanged": null,
    "citationPublicationRequired": null,
    "nativeLinkTitleUnavailable": null,
    "citationRenameScopeUnproven": null,
    "templateNumberInvalid": null,
    "templateMemberDuplicate": {
      "member": "text"
    },
    "proofreadingAnnotationWithReplacement": {
      "excerpt": "text",
      "finding": "text",
      "original": "text",
      "replacement": "text"
    },
    "proofreadingAnnotation": {
      "excerpt": "text",
      "finding": "text"
    },
    "proofreadingAttribution": null,
    "annotationLocaleInvalid": null,
    "titleUnconfirmed": null,
    "citationDisplayBoundary": null
  },
  "error.api.data": {
    "schemaConfigurationEncoding": null,
    "schemaChangedDuringEvaluation": null,
    "schemaConfigurationBudget": null,
    "managedLibraryBeforeSchema": null,
    "exactSchemaBaseChanged": null,
    "schemaInstallationPlanRequired": null,
    "projectionIncomplete": null,
    "selectedFieldNotInstalled": null,
    "dataEditIncomplete": null,
    "typeEditIncomplete": null,
    "sourcePatchBoundaryInvalid": null,
    "sourcePatchRangeInvalid": null,
    "trashReadOnly": null,
    "relationOwnerWorkspaceMissing": null,
    "periodCreationOutsideScope": null,
    "periodCompleteScopeRequired": null,
    "periodAlreadyExists": null,
    "periodPolicyMissing": null,
    "calendarProviderUnavailable": null,
    "zoneProviderUnavailable": null,
    "periodProviderIdentityMissing": null,
    "periodSeriesKeyNotStatic": null,
    "seriesPolicyUnavailable": null,
    "periodMultiplicityUnknown": null,
    "periodSubtreeUnavailable": null,
    "periodSubtreeOutsideCut": null,
    "subtreeParentMissing": null,
    "periodPolicyScopeUnsupported": null,
    "periodFieldMissing": null,
    "staticPeriodIdentityRequired": null,
    "uniqueLiveIdentityUnproved": null,
    "stableNodeLibraryRequired": null,
    "stableNodeUnavailable": null,
    "stableNodeAmbiguous": null,
    "trashReadOnlyRouteRequired": null,
    "resolvedSourceIdentityChanged": null,
    "exactTrashRowRequired": null,
    "uniqueTrashIdentityUnproved": null,
    "trashOriginalLibraryRequired": null,
    "trashNodeAbsent": null,
    "trashNodeAmbiguous": null,
    "trashRowChanged": null,
    "trashSourceUnavailable": null,
    "exactTrashSourceChanged": null,
    "lifecycleUnsupported": null,
    "stableScopeUnavailable": null,
    "stableScopePathMissing": null,
    "stableScopeChanged": null,
    "structuredQueryLibraryRequired": null,
    "queryDirectoryTraversal": null,
    "queryDirectoryUnavailable": null,
    "frozenSchemaRoleMissing": null,
    "frozenSchemaEncoding": null,
    "unexpectedSnapshotSource": null,
    "calledOwnerUnavailable": null,
    "calledOwnerIdentityMissing": null,
    "calledDefinitionUnadmitted": null,
    "pinnedDefinitionEncoding": null,
    "calledSchemaAuthorityMismatch": null,
    "calledSchemaEncoding": null,
    "selectedDefinitionUnavailable": null,
    "lifecycleTagsCaptureRequired": null,
    "frozenTagsMissing": null,
    "lifecycleTagsMismatch": null,
    "frozenTagWorkspaceMissing": null,
    "definitionClosureDepthBudget": null,
    "nestedScopeUnavailable": null,
    "nestedScopePathMissing": null,
    "queryScopeTraversal": null,
    "nestedScopeOutsideInventory": null,
    "lifecycleBaselineMismatch": null,
    "combinedLifecycleBudget": null,
    "competingLifecycleNode": null,
    "lifecycleSourceOutsideLibrary": null,
    "lifecycleSourceWorldMismatch": null,
    "queryCancelled": null,
    "queryRunUnavailable": null,
    "queryRunLimit": null,
    "queryEvaluationIncomplete": null,
    "definitionOwnerUnavailable": null,
    "definitionOwnerIdentityChanged": null,
    "definitionOwnerEncoding": null,
    "definitionOwnerUnadmitted": null,
    "newDraftDefinitionRequired": null,
    "admittedOwnerRequired": null,
    "draftOwnerChanged": null,
    "existingDefinitionMustBeSaved": null,
    "explicitSchemaBeforeQuery": null,
    "currentDefinitionOwnerRequired": null,
    "draftOwnerIdentityRequired": null,
    "explicitSchemaBaselineRequired": null,
    "ownerSnapshotUnavailable": null,
    "definitionKeyUnadmitted": null,
    "definitionSchemaChanged": null,
    "definitionProjectionUnavailable": null,
    "originalSourceBasisMismatch": null,
    "originalDefinitionKeyMissing": null,
    "originalDefinitionMissing": null,
    "originalSchemaEncoding": null,
    "originalCommittedSourceMismatch": null,
    "originalDefinitionNotCommitted": null,
    "originalDraftOwnerMissing": null,
    "committedLibraryUnavailable": null,
    "committedOwnerUnavailable": null,
    "originalEffectIdentityChanged": null,
    "ordinaryQueryPermissionMissing": null,
    "queryOwnerUnadmitted": null,
    "queryOwnerIdentityUnavailable": null,
    "querySchemaAuthorityMismatch": null,
    "retainedQuerySchemaEncoding": null,
    "originalDraftIdentityRequired": null,
    "queryBaselineMigrationRequired": null,
    "retainedDefinitionEncoding": null,
    "definitionKeyAdmissionMissing": null,
    "definitionKeyAtRevisionMissing": null,
    "savedQuerySchemaAuthorityMismatch": null,
    "savedQueryContractsChanged": null,
    "temporaryValidationRejected": null,
    "captureFieldUnknown": {
      "field": "text"
    },
    "captureFieldSuppliedTwice": {
      "field": "text"
    },
    "proposalValidationFailed": null,
    "frozenAdmittedScope": null,
    "queryIdentityUnavailable": null,
    "snapshotIdentityChanged": null,
    "snapshotSourceUnavailable": null,
    "snapshotSourceEncoding": null,
    "snapshotIdentityUnqualified": null,
    "observedSourceChanged": {
      "entityKey": "text"
    },
    "nativeProductBudget": null,
    "nativeProductsUnqualified": null,
    "nativeCompileFailed": null,
    "nativeWorkerUnavailable": null,
    "nativeProductDeadline": null,
    "nativeEnvironmentUnavailable": null,
    "nativeDiagnosticsInvalid": null,
    "nativeProductCoveragePartial": {
      "entityKey": "text"
    },
    "admittedSnapshotLabel": null,
    "definitionKeyUnadmittedReason": null,
    "frozenRequestInvalid": null
  },
  "error.api.embeddedQuery": {
    "queryDiscoveryIncomplete": null,
    "singleQueryProposalRequired": null,
    "readOnlySource": null,
    "draftSourceUnqualified": null,
    "builderCannotPreserve": null
  },
  "error.api.embeddedOutput": {
    "embeddedQueryCountBudget": null,
    "embeddedQueryOccurrenceUnqualified": null,
    "embeddedQueryResultMismatch": null,
    "uniqueEmbeddedOutputPositionRequired": null,
    "headingQueryTableUnsupported": null,
    "inlineQueryTableUnsupported": null,
    "pagedQueryPositionUnproved": null,
    "customQueryPaginationUnsupported": null,
    "embeddedPdfInputBudget": null,
    "queryRowCountUnrepresentable": null,
    "frozenRows": {
      "label": "text",
      "rows": "integer"
    },
    "completeCoverage": null,
    "partialCoverage": null,
    "currentAtRun": null,
    "currentnessUnconfirmed": null,
    "resultLimitReached": null,
    "aggregateInexact": null,
    "externalDraftPending": null,
    "conditionsUnknown": null,
    "completeEmpty": null,
    "partialEmpty": null,
    "selectedStaleRetained": null,
    "missingFrozenResult": {
      "label": "text"
    },
    "missingPagedFrozenResult": {
      "label": "text"
    },
    "pagedPartialRetained": null,
    "pagedStaleRetained": null
  },
  "error.api.citation": {
    "citationOwnerTraversal": null,
    "citationOwnerOutsideLibrary": null,
    "generatedBibliographyOccupied": null,
    "citationWorkspaceRequired": null,
    "citationOwnerOutsideCut": null,
    "citationDraftIdentityChanged": null,
    "citationSchemaRoleUnavailable": null,
    "workOutsideAuthorizedCut": {
      "key": "text"
    },
    "stableWorkUnavailable": {
      "key": "text"
    },
    "liveWorkUnadmitted": {
      "key": "text"
    },
    "exactWorkOutsideCut": {
      "key": "text"
    },
    "workBytesUnavailable": {
      "key": "text"
    },
    "workSourceEncoding": {
      "key": "text"
    },
    "installedWorkTypeUnavailable": {
      "key": "text"
    },
    "publicationFieldUnavailable": {
      "key": "text"
    }
  },
  "error.api.bibliographyImport": {
    "publicationFieldsConflict": {
      "conflicts": "text"
    }
  },
  "error.api.hostedRecognition": {
    "planSummary": null
  },
  "error.export.bibliography": {
    "publicationNotRecord": {
      "workKey": "text"
    },
    "requiredPublicationMember": {
      "workKey": "text",
      "member": "text"
    },
    "unsupportedWorkKind": {
      "workKey": "text",
      "kind": "text"
    },
    "contributorsUnavailable": {
      "workKey": "text"
    },
    "contributorAgentUnavailable": {
      "workKey": "text",
      "index": "integer"
    },
    "contributorAgentBranch": {
      "workKey": "text",
      "index": "integer"
    },
    "contributorNameMissing": {
      "workKey": "text",
      "index": "integer"
    },
    "contributorRoleUnknown": {
      "workKey": "text",
      "index": "integer"
    },
    "roleRetainedInExtension": {
      "role": "text"
    },
    "contributorRoleNotText": {
      "workKey": "text"
    },
    "authorEditorMissing": {
      "workKey": "text"
    },
    "standardFieldComparisonUnavailable": {
      "index": "integer",
      "field": "text"
    },
    "malformedRisLine": {
      "line": "integer"
    },
    "repeatedRisSingleton": {
      "tag": "text"
    },
    "invalidCslJson": null,
    "invalidBibtex": null,
    "invalidBibtexRole": {
      "role": "text"
    },
    "currentPublicationNotRecord": null,
    "importedPublicationNotRecord": null,
    "recordBudgetExceeded": null,
    "citationKeyInvalidOrDuplicate": null,
    "stableWorkAndFrozenBasisRequired": null,
    "generatedBytesExceeded": null,
    "issuedDateNotGregorianRepresentable": null,
    "publicationMemberExtensionOnly": null,
    "repeatedRoleExtensionOnly": null,
    "contributorExtensionOnly": null,
    "contributorDetailsExtensionOnly": null,
    "identifierSchemeUnavailable": null,
    "identifierValueUnavailable": null,
    "identifierDetailsExtensionOnly": null,
    "publicationKeywordNotText": null,
    "cslTypeUnsupported": null,
    "importBytesExceeded": null,
    "importUtfEightRequired": null,
    "importRecordsExceeded": null,
    "cslRecordArrayRequired": null,
    "cslItemNotRecord": null,
    "nonTextCslFieldPreserved": null,
    "cslContributorNotRecord": null,
    "cslContributorNameUnsupported": null,
    "additionalCslNamePartsPreserved": null,
    "cslContributorsOrderedArrayRequired": null,
    "cslDateUnsupported": null,
    "cslImpreciseDatePreserved": null,
    "unmappedCslMembersPreserved": null,
    "bibtexAbbreviationDuplicate": null,
    "bibtexFieldDuplicate": null,
    "bibtexNameAffixesPreserved": null,
    "bibtexImpreciseDatePreserved": null,
    "unmappedBibtexFieldsPreserved": null,
    "bibtexMarkupProjectedAsText": null,
    "risRecordMissingEndBeforeNext": null,
    "risRecordStartRequired": null,
    "risRecordEndRequired": null,
    "risDatePreservedWithoutDayInference": null,
    "risExactExtensionDuplicate": null,
    "unmappedRisTagsPreserved": null,
    "exactExtensionVersionUnsupported": null,
    "exactExtensionRecordRequired": null,
    "exactExtensionIdentityNotReused": null,
    "exactExtensionInvalid": null,
    "extensionHexInvalid": null
  },
  "error.export.bibliographyImport": {
    "malformedDoi": {
      "record": "integer"
    },
    "publicationShapeInvalid": {
      "record": "integer"
    },
    "referenceMappingUnavailable": {
      "record": "integer"
    },
    "paperWorkInvalid": {
      "record": "integer"
    },
    "formatUnsupported": null,
    "canonicalOperationUuidRequired": null,
    "importableRecordsMissing": null,
    "atomicFileCountExceeded": null,
    "exactPublicationFieldsConflict": null,
    "paperWorkTypeUnavailable": null,
    "publicationFieldUnavailable": null,
    "publicationResourcesInvalid": null,
    "importedPaperWorkUnqualified": null,
    "resourcePathCollision": null
  },
  "error.export.docxImport": {
    "originalBytesRetained": {
      "filename": "text",
      "mime": "text"
    },
    "languageSlotUnmapped": {
      "slot": "text",
      "tag": "text"
    },
    "languageRegionAmbiguous": {
      "tag": "text"
    },
    "languageSubtagsUnmapped": {
      "tag": "text"
    },
    "characterLanguageSlotUnknown": {
      "characters": "text"
    },
    "languageSlotMissing": {
      "slot": "text"
    },
    "languagePropertyUnmapped": {
      "property": "text"
    },
    "languageSlotUnused": {
      "slot": "text",
      "value": "text"
    },
    "languageStyleDuplicate": {
      "style": "text"
    },
    "languageInheritanceInvalid": {
      "style": "text"
    },
    "languageStyleUnavailable": {
      "style": "text"
    },
    "noteIdentityUnavailable": {
      "kind": "text",
      "id": "text"
    },
    "mathUnmapped": null,
    "elementPartlySupported": {
      "element": "text"
    },
    "blockPartlyMapped": {
      "element": "text"
    },
    "noteReferenceMissing": {
      "kind": "text",
      "id": "text"
    },
    "commentRichContentLoss": {
      "id": "text"
    },
    "commentTargetUnmapped": {
      "id": "text"
    },
    "headingLevelUnproven": null,
    "languageStylesExceeded": null,
    "multipleDefaultStyles": null,
    "repeatedNoteReferenceIdInvalid": null,
    "repeatedNoteBodyNotUnique": null,
    "noteMarkerIdInvalid": null,
    "noteReviewCrossPartMappingUnavailable": null,
    "headingNumberingNotFullyMapped": null,
    "listNumberingNotFullyMapped": null,
    "paragraphFormatRevisionPreserved": null,
    "insertionWrapperBoundaryUnproven": null,
    "commentStartDuplicate": null,
    "customNoteMarkerUnmapped": null,
    "noteReferenceBookmarkNotUnique": null,
    "revisionCrossesLanguageWrappers": null,
    "structuralRevisionNotExecutable": null,
    "nestedRevisionNotAutoApplicable": null,
    "characterFormatRevisionPreserved": null,
    "linkTargetUnsafeMapping": null,
    "imageFormatUnsupported": null,
    "imageLayoutNotFullyMapped": null,
    "imageRelationshipUnreadable": null,
    "dynamicFieldSemanticsPreserved": null,
    "captionPairingAppliedWithFormatLoss": null,
    "nonLeadingRepeatedHeaderUnmapped": null,
    "tableStructureNotFullyMapped": null,
    "operationIdRequired": null,
    "bodyMissing": null,
    "nativeSyntaxValidationFailed": null,
    "emptyBodyInsertionUnproven": null,
    "commentIdMissing": null,
    "commentIdDuplicate": null,
    "commentParagraphIdDuplicate": null,
    "editableBodyWithLayoutLimits": null,
    "legacyOriginalMetadataInvalid": null,
    "importOwnerMissing": null,
    "importResourceManifestMissing": null,
    "importResourceManifestInvalid": null,
    "legacyOriginalBudgetOverflow": null,
    "legacyOriginalUnsafe": null,
    "legacyOriginalExtensionUnsupported": null,
    "legacyOriginalResourceOccupied": null,
    "importResourceCountExceeded": null,
    "captionPairingUnconfirmed": null,
    "fieldVisibleResultOnly": null
  },
  "error.export.docxMath": {
    "requiredArgumentMissing": {
      "element": "text",
      "argument": "text"
    },
    "childUnsupported": {
      "element": "text",
      "child": "text"
    },
    "operatorUnsupported": {
      "operator": "text"
    },
    "structureUnmapped": {
      "element": "text"
    },
    "fontFamilyUnsupported": {
      "family": "text"
    },
    "fontStyleUnsupported": {
      "style": "text"
    },
    "officeMathObjectRequired": null,
    "emptyEquationPreserved": null,
    "equationBytesExceeded": null,
    "textOutsideMathRun": null,
    "equationStructureExceeded": null,
    "multipleMathObjectsNotMerged": null,
    "commentStartIdMissing": null,
    "commentEndIdMissing": null,
    "controlRunPropertiesDuplicate": null,
    "controlRunPropertiesContainText": null,
    "controlRunPropertiesUnknownNesting": null,
    "ordinaryWordRunNotMath": null,
    "fractionLayoutUnsupported": null,
    "manualBreakOrAlignmentUnsupported": null,
    "mathTextUnknownNesting": null,
    "mathTextControlCharacterUnsupported": null,
    "matrixRowsOutOfRange": null,
    "matrixShapeInvalid": null,
    "delimiterUnsupported": null
  },
  "error.export.docxNotes": {
    "numberingLayoutUnmapped": {
      "tag": "text"
    },
    "duplicateIdentity": {
      "kind": "text",
      "id": "text"
    },
    "captionPreviewChanged": null,
    "wordBodyMissing": null,
    "captionPairingInvalid": null,
    "noteRootMismatch": null,
    "ordinaryNoteIdInvalid": null
  },
  "error.export.docx": {
    "templatePartMissing": {
      "part": "text"
    },
    "headingPatternLoss": {
      "pattern": "text"
    },
    "templateBindingMissing": {
      "tag": "text"
    },
    "lossesDeclined": {
      "codes": "text"
    },
    "controlPositionUnsupported": {
      "tag": "text"
    },
    "controlBindingRetained": {
      "tag": "text"
    },
    "noteBodyUnavailable": {
      "kind": "text",
      "id": "text"
    },
    "headingDepthUnsupported": {
      "depth": "integer"
    },
    "linkBookmarkUnavailable": {
      "href": "text"
    },
    "linkRouteUnavailable": {
      "href": "text"
    },
    "fontSizeUnmapped": {
      "value": "text"
    },
    "colorUnmapped": {
      "value": "text"
    },
    "styleUnmapped": {
      "property": "text",
      "value": "text"
    },
    "imageUnsupported": {
      "mime": "text"
    },
    "invalidXml": null,
    "successfulFrozenHtmlRequired": null,
    "sameCompileProductsRequired": null,
    "finalSemanticTreeMissing": null,
    "fieldControlCharacterUnsupported": null,
    "mainDocumentMissing": null,
    "bodyNotBound": null,
    "templateBodyMissing": null,
    "officeHostValidationPending": null,
    "fontsNotEmbedded": null,
    "semanticTreeExceeded": null,
    "textBudgetExceeded": null,
    "displayControlCharacterUnsupported": null,
    "headingRoleUnproven": null,
    "templateNamespaceUnsupported": null,
    "structuralBindingRepeated": null,
    "contentControlBodyMissing": null,
    "uniqueTitleMissing": null,
    "bodyBindingRepeated": null,
    "blockBodyControlRequired": null,
    "blockQueryControlRequired": null,
    "equationAndCaptionNumberingConflict": null,
    "customCaptionNumberingUnmapped": null,
    "counterPatternMismatch": null,
    "captionCounterNotUnique": null,
    "templateNoteNumberingCustom": null,
    "customNoteNumberingUnmapped": null,
    "endnoteLayoutUnmapped": null,
    "nestedNoteUnmapped": null,
    "noteDefinitionNotUnique": null,
    "unsupportedHtmlDescriptionOnly": null,
    "displayHeadingRoleMissing": null,
    "runInHeadingAfterText": null,
    "runInBodyFontUnresolved": null,
    "runInHeadingWholeParagraph": null,
    "numberReferenceBookmarkNotUnique": null,
    "paginationRegionNotEditableEquivalent": null,
    "inlineBlockFlattened": null,
    "imageFrozenBytesMissing": null,
    "imageBytesExceeded": null,
    "imageBase64Invalid": null,
    "imageDimensionsInvalid": null,
    "headingCountOverflow": null,
    "headingCounterStateUnproven": null,
    "listDepthExceeded": null,
    "customListMarkerPreserved": null,
    "tableRowsExceeded": null,
    "nonLeadingHeaderRepeatUnmapped": null,
    "tableSpansOverlap": null,
    "tableColumnsExceeded": null,
    "tableRowSpanOutOfBounds": null,
    "tableSpanInvalid": null,
    "tableSpanExceeded": null,
    "templateMainDocumentMissing": null,
    "editableContentControlOutput": null,
    "editableFrozenHtmlOutput": null
  },
  "error.export.nativePackage": {
    "bibliographyInvalid": null,
    "unsafeMemberPath": {
      "path": "text"
    },
    "memberManifestMismatch": {
      "path": "text"
    },
    "tagJson": null,
    "manifestJson": null,
    "bibliographyOwnerRequired": null,
    "bibliographyMemberOccupied": null,
    "bibliographyPackageBudgetExceeded": null,
    "bibliographyBytesExceeded": null,
    "bibliographyUtfEightRequired": null,
    "bibliographyAbbreviationDuplicate": null,
    "bibliographyFieldDuplicate": null,
    "bibliographyRecordRangeRequired": null,
    "memberPathNoncanonical": null,
    "formatVersionOrScopeUnsupported": null,
    "packageWorkspaceUuidRequired": null,
    "packageIncompleteOrMemberBudgetExceeded": null,
    "memberPathCollision": null,
    "declaredMemberMissing": null,
    "identityRevisionUuidRequired": null,
    "sourceNodeIdentityMissing": null,
    "sourceIdentityPathOrEncodingNoncanonical": null,
    "resourceIdentityMissing": null,
    "resourceIdentityOrOwnerNoncanonical": null,
    "portableConfigPathInvalid": null,
    "ownedDocumentPathInvalid": null,
    "bibliographyPathOrRoleInvalid": null,
    "localStateNotPortable": null,
    "ownerOutsidePackage": null,
    "nodeOwnershipBoundaryCrossed": null,
    "frozenSchemaUnavailable": null,
    "fileDirectoryOverlap": null,
    "manifestBytesExceeded": null,
    "zipTotalBytesExceeded": null,
    "zipBytesExceeded": null,
    "zipEndRecordMissing": null,
    "zipEndRecordTruncated": null,
    "classicSingleDiskZipRequired": null,
    "declaredZipMemberCountExceeded": null,
    "zipMemberCountExceeded": null,
    "zipMemberNameUtfEightRequired": null,
    "zipMemberUnsupported": null,
    "byteCountOverflow": null,
    "expandedPackageBytesExceeded": null,
    "zipMemberSizeOrChecksumInvalid": null,
    "manifestMissing": null,
    "existingRawFile": null,
    "versionUnsupported": {
      "version": "integer"
    },
    "manifestMembersExceeded": null
  },
  "error.export.recognition": {
    "authorFieldsInvalid": null,
    "mappedFieldNotInstalled": null,
    "mappedTypeRequired": null,
    "scalarMappingNotApplicable": null,
    "scalarCodecUnsupported": null,
    "fieldShapeUnsupported": null,
    "confirmedValueShapeMismatch": null,
    "inputUnsupported": null,
    "inputReviewOrEvidenceExceeded": null,
    "reviewInvalid": null,
    "originalDigestMismatch": null,
    "newJobRequiredAfterFailure": null,
    "partialAcceptanceRequired": null,
    "confirmedFieldCandidateMissing": null,
    "confirmationSchemeOrKeysInvalid": null,
    "candidateOrManualCorrectionRequired": null,
    "mappedFieldCandidateConflict": null,
    "mappedCodecKindMismatch": null,
    "structureDuplicateOrUnfrozen": null,
    "numberingChoiceUnsupported": null,
    "blockDuplicateOrProvenanceMissing": null,
    "numberingOffsetsInvalidAfterManualEdit": null,
    "numberingContentRangeMissing": null,
    "headingLevelRebuildUnsupported": null,
    "counterProposalRequired": null,
    "counterPatternUnsupported": null,
    "frozenGridCandidateRequired": null,
    "confirmedTableCellsMissing": null,
    "boundedRectangularTableRequired": null,
    "blockKindUnsupported": null,
    "generatedSourceExceeded": null,
    "editableRecognitionWithOriginalRetained": null
  },
  "error.export.xlsx": {
    "summary": {
      "sheets": "integer",
      "rows": "integer",
      "structure": "text"
    },
    "workbookPartMissing": {
      "part": "text"
    },
    "templateAnchorAmbiguous": {
      "name": "text"
    },
    "templateAnchorUnsupported": {
      "name": "text"
    },
    "invalidXml": null,
    "queryTotalNotExactComplete": null,
    "queryFreshnessRetained": null,
    "fontsNotEmbedded": null,
    "sheetOrFieldTemplateRequired": null,
    "sheetNameDuplicate": null,
    "sheetDimensionsExceeded": null,
    "queryColumnsNonemptyUniqueRequired": null,
    "columnOrderIncomplete": null,
    "cellBudgetExceeded": null,
    "inputBytesExceeded": null,
    "nativeValueStructureExceeded": null,
    "sheetNameInvalid": null,
    "structureSheetExceeded": null,
    "integerAsExactText": null,
    "exactNumericSpellingAsText": null,
    "temporalValuesAsExactText": null,
    "nestedValuesAsJson": null,
    "readableTextLimitExceeded": null,
    "sheetOutputExceeded": null,
    "packageBudgetExceeded": null,
    "templateXmlBoundedUtfEightRequired": null,
    "templateXmlStructureExceeded": null,
    "xmlElementNameInvalid": null,
    "xmlAttributeInvalid": null,
    "xmlAttributeDuplicate": null,
    "xmlMultipleRoots": null,
    "xmlEndUnexpected": null,
    "xmlTextOutsideRoot": null,
    "xmlDeclarationsForbidden": null,
    "xmlUnresolvedEntitiesForbidden": null,
    "xmlEntityOutsideRoot": null,
    "xmlVersionUnsupported": null,
    "xmlEncodingUnsupported": null,
    "xmlElementUnclosed": null,
    "xmlRootMissing": null,
    "templateUploadExceeded": null,
    "templatePartCountExceeded": null,
    "templatePartPathUnsafe": null,
    "activeWorkbookUnsupported": null,
    "templatePartCaseAmbiguous": null,
    "templatePartSizeExceeded": null,
    "templateDecompressionExceeded": null,
    "templatePartDuplicate": null,
    "relationshipNamespaceOrRootInvalid": null,
    "relationshipElementUnsupported": null,
    "externalRelationshipUnsupported": null,
    "relationshipTargetMissing": null,
    "relationshipPartMissing": null,
    "activeFormulaUnsupported": null,
    "macroContentTypeUnsupported": null,
    "standardPackageRootRequired": null,
    "contentTypesNamespaceOrRootInvalid": null,
    "ordinaryWorkbookContentTypeRequired": null,
    "relationshipLocationUnsupported": null,
    "relationshipUriUnsupported": null,
    "relationshipEscapesPackage": null,
    "relationshipTargetEmpty": null,
    "workbookRelationshipIdMissing": null,
    "workbookRelationshipIdDuplicate": null,
    "transitionalWorkbookRequired": null,
    "workbookSheetsMissing": null,
    "workbookSheetsContentUnsupported": null,
    "sheetNameMissing": null,
    "sheetIdInvalid": null,
    "sheetRelationshipMissing": null,
    "sheetRelationshipUnavailable": null,
    "nonWorksheetSheetUnsupported": null,
    "worksheetTargetMissing": null,
    "workbookSheetsAmbiguous": null,
    "sheetNameAlreadyExists": null,
    "sheetIdOverflow": null,
    "sheetsMissing": null,
    "prefixedContainerInsertionUnsupported": null,
    "xmlInvalid": null,
    "definedNameAbsoluteCellRequired": null,
    "cellColumnInvalid": null,
    "uppercaseColumnAddressRequired": null,
    "definedNameAbsoluteRowRequired": null,
    "cellRowInvalid": null,
    "cellAddressOutOfBounds": null,
    "cellRangeReversed": null,
    "definedNameReferenceUnsupported": null,
    "externalOrMultiSheetNameUnsupported": null,
    "definedNameNameMissing": null,
    "sheetScopedNameUnsupported": null,
    "definedNameSheetUnavailable": null,
    "worksheetPathUnsupported": null,
    "tableRelationshipMissing": null,
    "tableRelationshipInvalid": null,
    "tableTargetMissing": null,
    "tableNameMissing": null,
    "tableRangeMissing": null,
    "queryTableHeaderRequired": null,
    "tableTotalsRowsInvalid": null,
    "tableTotalsShapeUnsupported": null,
    "tableColumnsMissing": null,
    "calculatedColumnOverwriteForbidden": null,
    "tableColumnNameMissing": null,
    "tableWidthMismatch": null,
    "standardAnchorCountExceeded": null,
    "anchorCellsExceeded": null,
    "editableWorksheetKindRequired": null,
    "protectedAnchorUnsupported": null,
    "mergeReferenceMissing": null,
    "anchorOverlapsMerge": null,
    "explicitCellAddressRequired": null,
    "anchorContentUnsupported": null,
    "anchorOverlapsFormulaRange": null,
    "explicitAnchorMappingRequired": null,
    "combinedMappingPreallocationExceeded": null,
    "mappingsOverlap": null,
    "namedRangeOverlapsTable": null,
    "typedFieldSingleCellNameRequired": null,
    "querySheetUnavailable": null,
    "queryAnchorBoundsExceeded": null,
    "queryColumnsMismatch": null,
    "querySheetMappingRequired": null,
    "combinedMappingCellsExceeded": null,
    "formulaRecalculationRequested": null,
    "boundedSlotsPreserveStructure": null,
    "xmlReplacementsInvalidOrOverlapping": null,
    "modifiedSheetBytesExceeded": null,
    "editedRowContentUnsupported": null,
    "templateCellAddressMissing": null,
    "rowCellAddressOrderInvalid": null,
    "sheetDataMissing": null,
    "prefixedSheetDataInsertionUnsupported": null,
    "sheetDataContentUnsupported": null,
    "rowExplicitAddressRequired": null,
    "rowOrderInvalid": null,
    "sheetDimensionMissing": null,
    "standardNameAmbiguous": null,
    "relationshipPartNameInvalid": null
  },
  "error.knowledge.copy": {
    "authoritativeControlMissing": {
      "control": "text"
    },
    "sourceIdentityUnavailable": null,
    "sourceNativeIdentityMissing": null,
    "savedReferenceOwnerMismatch": null,
    "directControlDictionaryRequired": null,
    "controlKeyComputed": null,
    "controlDictionarySpread": null,
    "controlKeyDuplicate": null,
    "exactStringControlRequired": null,
    "controlSourceRangeMissing": null,
    "queryTraversalDepthExceeded": null,
    "queryArrayNativeMembersRequired": null,
    "queryArraySpread": null,
    "queryColumnsPlanMismatch": null,
    "queryDefaultDepthExceeded": null,
    "queryListDefaultMismatch": null,
    "queryDefaultUnionAmbiguous": null,
    "queryOrderPlanMismatch": null,
    "queryAggregatesPlanMismatch": null,
    "queryParametersPlanMismatch": null,
    "savedCallOwnerNodeRefRequired": null,
    "unionProducerArrayRequired": null,
    "producerArraySpread": null,
    "unionSourcePlanMismatch": null,
    "savedQueryMetadataNotDirect": null,
    "savedQueryCallMissing": null,
    "savedQueryDictionaryMissing": null,
    "applicationKeyDynamic": null,
    "applicationDictionarySpread": null,
    "applicationKeyDuplicate": null,
    "applicationBindingUnproven": null,
    "applicationDefinitionUnknownOrComputed": null,
    "definitionKeyMissing": null,
    "definitionKeyNotLiteral": null,
    "definitionKeyInvalidOrDuplicate": null,
    "applicationLabelMissing": null,
    "applicationLabelInvalidOrDuplicate": null,
    "definitionNotClosedSavedQuery": null,
    "definitionKeySourceSlotMissing": null,
    "resourceCrossVolumeRoundTripUnsupported": null,
    "resourcePathAstSlotMissing": null,
    "sourceSlotsOverlap": null,
    "sourceSlotFrozenBytesMismatch": null,
    "rewrittenSourceInvalid": null,
    "independentDestinationsRequired": null,
    "sourceMappedTwice": null,
    "freshNodeIdentityRequired": null,
    "tagMappingInvalid": null,
    "freshResourceIdentityRequired": null,
    "resourceOutsideAuthorizedInventory": null,
    "selectedResourceBytesMissing": null,
    "freshDefinitionKeysRequired": null,
    "freshAnnotationIdsRequired": null,
    "sourceEncodingInvalid": null,
    "originalSourceOwnerRequired": null,
    "sourceInventoryMismatch": null,
    "freshNodeMappingMissing": null,
    "rootMetadataSlotUnproven": null,
    "originalIdOwnerMismatch": null,
    "applicationOwnerKeyMappingRequired": null,
    "freshDefinitionUuidRequired": null,
    "foreignQuerySchemaMappingRequired": null,
    "queryTagDefaultMappingRequired": null,
    "typedReferenceStringSlotRequired": null,
    "nodeReferenceUnresolved": null,
    "nodeReferenceFragmentForbidden": null,
    "foreignTagMappingsRequired": null,
    "definitionReferenceSlotsNotStrings": null,
    "pinnedRevisionSlotNotString": null,
    "currentReferenceHistoricalRevisionUnexplained": null,
    "currentReferenceMappingMismatch": null,
    "copiedResourceBytesIncomplete": null,
    "resourceAbsolutePathRequired": null,
    "annotationMappingRequired": null,
    "replyClosureIncomplete": null,
    "templateIdentityAndTitleRequired": null,
    "registeredRevisionNotCurrent": null,
    "templateSourceInvalid": null,
    "parameterSlotsInvalid": null,
    "parameterControlRewriteForbidden": null,
    "parameterLiteralSlotRequired": null,
    "parameterDefaultTypeMismatch": null,
    "parameterSlotsOverlap": null,
    "undeclaredTemplateInput": null,
    "includeDependencyMapIncomplete": null,
    "functionAliasDestinationMapIncomplete": null,
    "indirectCallDestinationUnproven": null,
    "computedLinkDestinationUnproven": null,
    "resourceFunctionBindingUnproven": null,
    "resourceExternalDependencyRetained": null,
    "resourceOutsideCopyClosure": null,
    "computedResourceDependencyMapIncomplete": null,
    "typedReferenceSlotsUnproven": null,
    "referenceKindUnknownPreserved": null,
    "pinnedReferenceExternalDependencyRetained": null,
    "ambiguousOriginalLinkPreserved": null,
    "resourceLinkExternalDependencyRetained": null,
    "invalidEvidencePreservedWithDiscussion": null,
    "historicalDiscussionTargetRetained": null,
    "resourceDiscussionTargetRetained": null,
    "definitionQualificationFailed": null,
    "lossesDeclined": null,
    "lossAtPath": {
      "path": "text"
    }
  },
  "error.knowledge.template": {
    "parameterRequired": {
      "name": "text"
    },
    "parameterWrongType": {
      "name": "text"
    }
  },
  "error.knowledge.annotations": {
    "invalidJson": null,
    "recordNotEditable": null,
    "targetEvidenceInvalid": null,
    "coordinateBasisMismatch": null,
    "formatUnknown": null,
    "annotationsArrayMissing": null,
    "identityOrStateInvalid": null,
    "suggestionStateInvalid": null,
    "replyTargetInvalid": null,
    "replyCycle": null,
    "jsonNumericBytesInvalid": null,
    "jsonNumberNotRetainable": null,
    "jsonNumberNotExactRoundTrip": null,
    "annotationOutsideDocument": null,
    "originalRecordNotEditable": null,
    "storedAnnotationRequired": null,
    "rejectPendingOnly": null,
    "replyParentRequired": null,
    "separateReconfirmationPreviewRequired": null,
    "authoredSourceTargetRequired": null,
    "storedPendingSuggestionRequired": null,
    "reconfirmPendingOnly": null,
    "wholeGraphemeEndpointsRequired": null,
    "invalidTargetNotExecutable": null,
    "annotationMissing": null,
    "suggestionNotPending": null,
    "verifiedSourceSelectionRequired": null,
    "sourceBasisChanged": null,
    "editorProofRequired": null
  },
  "error.export": {
    "io": null,
    "json": null,
    "archive": null,
    "xml": null,
    "dataQualification": null,
    "nativePackageInvalid": null,
    "lossAtLocation": {
      "location": "text"
    },
    "lossReported": null
  },
  "error.knowledge": {
    "json": null,
    "matcher": null,
    "dataQualification": null
  },
  "error.knowledge.proofreading": {
    "typoDictionaryMissing": null,
    "sensitiveDictionaryMissing": null,
    "suspiciousCharacter": {
      "codepoint": "text"
    },
    "sharedLexiconProvenanceRequired": null,
    "schemeUnsupported": null,
    "rulesOrAllowlistExceeded": null,
    "ruleDefinitionInvalid": null,
    "allowlistTermInvalid": null,
    "exactNonemptySelectionRequired": null,
    "legacyLanguageScopeUnconfirmed": null,
    "segmentRuleBudgetReached": null,
    "characterBudgetReached": null,
    "pairedSymbolsCrossNested": null,
    "openingSymbolMissing": null,
    "closingSymbolMissing": null,
    "resultBudgetReached": null,
    "segmentDictionaryBudgetReached": null,
    "inapplicableRulesOrDependencies": null
  },
  "error.export.docxPackage": {
    "archiveBytesExceeded": null,
    "partCountExceeded": null,
    "partPathUnsafe": null,
    "symbolicLinkForbidden": null,
    "budgetOverflow": null,
    "expandedBytesExceeded": null,
    "activeContentUnsupported": null,
    "partExpansionExceeded": null,
    "partPathDuplicate": null,
    "activeFieldForbidden": null,
    "altChunkUnsupported": null,
    "mainDocumentPathUnsupported": null,
    "contentTypesInvalid": null,
    "macroEnabledUnsupported": null,
    "commentRelationshipNotUnique": null,
    "externalCommentPartForbidden": null,
    "commentTargetMissing": null,
    "commentPartMissing": null,
    "partPathInvalid": null,
    "partDirectoryMissing": null,
    "relationshipNamespaceRequired": null,
    "externalResourceForbidden": null,
    "resourceRelationshipUnsafe": null
  },
  "error.export.docxReview": {
    "commentBudgetExceeded": null,
    "reviewIdOutOfRange": null,
    "mathRevisionDiscussionOnly": null,
    "commentTargetNotUnique": null,
    "overlappingRevisionCommentOnly": null,
    "replyParentNotExported": null,
    "reviewCompatibilityUpgraded": null
  },
  "error.export.docxStyles": {
    "wordNamespacePrefixRequired": null,
    "styleInheritanceCycle": null,
    "styleInheritanceTooDeep": null
  },
  "error.export.docxXml": {
    "utfEightRequired": null,
    "bytesExceeded": null,
    "nameInvalid": null,
    "attributeInvalid": null,
    "closingTagMismatch": null,
    "textInvalid": null,
    "textOutsideRoot": null,
    "entityInvalid": null,
    "entityOutsideRoot": null,
    "cdataInvalid": null,
    "dtdOrProcessingInstructionForbidden": null,
    "unclosed": null,
    "rootMissing": null,
    "multipleRoots": null
  },
  "error.knowledge.sourceEdit": {
    "utfEightRangeInvalid": null,
    "sourcePreimageChanged": null,
    "proposedSourceInvalid": null
  },
  "error.knowledge.links": {
    "percentEscapeMalformed": null,
    "escapeMalformed": null,
    "encodedSeparatorForbidden": null,
    "componentEncodingInvalid": null,
    "controlsOrBackslashesForbidden": null,
    "inventoryPathNoncanonical": null,
    "fragmentSeparatorUnencoded": null,
    "fullNodeIdentityRequired": null,
    "uuidRequired": null,
    "fullResourceIdentityRequired": null,
    "resourceIdentityInvalid": null,
    "workspacePathRequired": null,
    "workspaceAuthorityUnknown": null,
    "platformFileUrlInvalid": null,
    "localFileUrlRequired": null,
    "fileAliasCanonicalizationRequired": null,
    "fileUrlNotLocalPath": null,
    "relativePathRequired": null,
    "relativePathEscapesLibrary": null,
    "pathComponentEmpty": null,
    "canonicalFileUrlRequired": null,
    "localFileUrlNoncanonical": null,
    "relativePathCrossLibraryForbidden": null,
    "admittedResourceIdentityMissing": null,
    "canonicalResourceUrlRequired": null,
    "resourceLocalUrlMissing": null,
    "resourceWorkspaceIdentityMissing": null,
    "resourcePathNotQualifiedByRoot": null,
    "sameLibraryPathsUnqualified": null,
    "exactAuthoredLinkRequired": null,
    "targetOrFragmentAmbiguous": null,
    "resolvedNodeLeftInventory": null,
    "resolvedResourceLeftInventory": null,
    "targetIdentityNotAdmitted": null,
    "convertedTargetMismatch": null,
    "linkMissingAfterReadback": null,
    "destinationChangedAfterReadback": null,
    "explicitSourceEditRequired": null
  },
  "error.knowledge.mentions": {
    "explicitTargetRequired": null,
    "targetNoLongerAuthorized": null,
    "sourceWriterNotUniqueWholeGrapheme": null,
    "ordinaryTextLeafRequired": null,
    "targetTermChanged": null,
    "nativeLinkBindingUnproven": null
  },
  "error.knowledge.processingSettings": {
    "versionUnsupported": null,
    "localeCodeInvalid": null,
    "explicitBoundedSettingsRequired": null,
    "dependencyIdentityVersionRequired": null,
    "universalScopeConflict": null,
    "ruleScopeInvalid": null,
    "ruleDependencyIdentityVersionRequired": null
  },
  "error.export.recoveryBackup": {
    "originalManifestMismatch": null,
    "zipBytesExceeded": null
  },
  "contentLanguage": {
    "output": null,
    "annotation": null,
    "help": null
  },
  "error.api.sync": {
    "pairingIdentityMismatch": null,
    "adoptionPreviewBudget": null,
    "nativeValidationNoteBudget": null,
    "nativeInputMissing": null,
    "nativeValidationWorkerBudget": null,
    "nativeValidationTimedOut": null,
    "nativeResultInvalid": null,
    "nativeProductsInvalid": null,
    "nativeProductByteBudget": null
  },
  "engine.style.label": {
    "bodyFont": null,
    "bodySize": null,
    "layoutLanguage": null,
    "layoutRegion": null,
    "codeFont": null,
    "paragraphLeading": null,
    "tableStroke": null
  },
  "error.data.embeddedQuery": {
    "queryNativeWriterNotUnique": null,
    "unknownQueryArrangement": null,
    "adjacentQueryAbsent": null,
    "adjacentQueryWriterNotUnique": null,
    "authorContentBlocksQueryMove": null,
    "queryOccurrenceNotDirectDefinition": null,
    "duplicateQueryKeyBlocksWriter": null,
    "queryOccurrenceBasisExpired": null,
    "querySourceWriterUnavailable": null,
    "querySourceProposalExceedsBudget": null,
    "queryCannotRoundTripBasicBuilder": null,
    "queryCarrierAstLocationLost": null,
    "queryCarrierArgumentAmbiguous": null,
    "queryCarrierComputed": null,
    "queryBuilderCannotPreserveChangedValueSource": null,
    "queryBuilderNativeReadbackFailed": null,
    "queryBuilderPlanReadbackMismatch": null
  },
  "error.data.narrow": {
    "narrowFieldProfileUnavailable": null,
    "selectedFieldConstraintRejectedProposal": null
  },
  "error.data.native": {
    "nativeWriterOutputBudgetExceeded": null,
    "integerOutsideI64": null,
    "invalidFloat": null,
    "nonfiniteFloat": null,
    "decimalOutsideNativeRange": null,
    "invalidCivilDate": null,
    "invalidCivilTime": null,
    "invalidLocalDatetime": null,
    "invalidIntegerSeconds": null,
    "duplicateRecordMember": null,
    "nativeValueTraversalBudgetExceeded": null,
    "nativeValueByteOrNodeBudgetExceeded": null,
    "nativeExpressionByteBudgetExceeded": null,
    "invalidTypstSyntax": null,
    "nativeExpressionMissing": null,
    "nativeExpressionUndecodable": null,
    "invalidExactDecimal": null,
    "invalidDecimal": null,
    "decoderTraversalBudget": null,
    "recordKeyDuplicate": null,
    "expressionComputed": null,
    "expressionUnsupported": null
  },
  "error.data.projection": {
    "rootControlUnavailable": null,
    "validatorMissing": null,
    "resourceNotLive": null,
    "structuredSourceByteBudgetExceeded": null,
    "directMetadataBindingUnavailableOrAmbiguous": null,
    "certifiedAstDeclarationMissing": null,
    "rootMetadataRequiresOneDictionary": null,
    "rootMetadataNotDirectDictionary": null,
    "dynamicDictionaryKey": null,
    "rootMetadataSpreadUnsupported": null,
    "duplicateDecodedRootKey": null,
    "idRequiresDirectLowercaseUuidV4": null,
    "typesRequiresDirectArrayAndStrings": null,
    "typesRequiresDirectStringArray": null,
    "typesContainsNonString": null,
    "controlTypesUnqualifiedOrConflicting": null,
    "fieldNotContributedByCurrentTypes": null,
    "computedOrProviderUnavailableFieldReadOnly": null,
    "nativeWriterExactReadbackFailed": null,
    "valuePathHasNoExactAuthorExpression": null,
    "computedValueOverwriteForbidden": null,
    "missingNestedMemberNotWritableSlot": null,
    "fieldEditChangedControlAuthority": null,
    "fieldPatchNativeValueOrOrderMismatch": null,
    "recordBranchRequiresRecordTarget": null,
    "structuralEditCannotPreserveUntouchedSlots": null,
    "recordMemberReorderRequiresSourceEdit": null,
    "unknownAuthorMembersReadOnly": null,
    "changedMemberAbsentFromNewBranch": null,
    "certifiedMemberSeparatorMissing": null,
    "unboundMemberAdditionForbidden": null,
    "unboundNestedMemberCreationForbidden": null,
    "arrayTransformationWorkBudgetExceeded": null,
    "arrayItemPreservationBasisUncertified": null,
    "arrayCannotOverwriteOrInventUnknownMembers": null,
    "unboundAuthorMemberWriterUnavailable": null,
    "nestedSourceMemberMissing": null,
    "invalidItemOrdinal": null,
    "typedPathSchemaMismatch": null,
    "typeCompositionInvalidOrConflicting": null,
    "computedTypes": null,
    "typeChangeRequiresSameDraftFieldRepair": null,
    "typeClosureUnavailable": null,
    "coreAllocatedUuidV4Required": null,
    "typeCompositionUnavailable": null,
    "captureFieldUnbound": {
      "fieldKey": "text"
    },
    "captureFieldSuppliedByKeyAndId": {
      "fieldId": "text"
    },
    "nativeDefaultSourceMissing": null,
    "requiredCaptureFieldMissing": {
      "fieldKey": "text"
    },
    "creationTemplateWriterMismatch": null,
    "nameDictionaryControlUnavailable": null,
    "installedNameSemanticsUnavailable": {
      "fieldId": "text"
    },
    "unknownNameMembersPreserved": {
      "fieldId": "text"
    },
    "nameFieldStateUnavailable": {
      "fieldId": "text",
      "cellState": "text"
    },
    "requiredFieldAbsent": {
      "fieldId": "text"
    },
    "fieldEditMustPreserveQualifiedControls": null,
    "selectedFieldIdNotInstalled": null,
    "selectedFieldNotContributedByCurrentTypes": null,
    "resourceSelectorNotScalarRef": null,
    "requiredResourceNotExactLiveAdmittedObject": null,
    "resourceMetadataSlotUnavailable": null,
    "resourceBelongsToDifferentAuthorOwner": null,
    "ownerContextSlotUnavailable": null,
    "requiredEventRangeUnavailable": null,
    "unsupportedTypeValidatorInvocation": null,
    "validationUnavailable": null,
    "fieldEditValidationFailed": {
      "field": "text",
      "state": "text"
    },
    "typedReferenceClosureIncomplete": null,
    "captureFieldValidationFailed": {
      "field": "text"
    },
    "fieldValueInvalid": {
      "field": "text"
    },
    "fieldValueUnavailable": {
      "field": "text"
    },
    "constraintFieldSelectorRequired": null,
    "constraintFieldClosureMissing": null,
    "constraintInputNotValue": {
      "field": "text"
    },
    "unboundRootOutsideTypedClosure": null,
    "fieldTypedValueUnavailable": {
      "field": "text"
    },
    "fieldAuthorMembersUnbound": {
      "field": "text"
    },
    "fieldRefClosureComputed": {
      "field": "text"
    }
  },
  "error.data.definitionPreflight": {
    "hostBudgetExhausted": null,
    "requiredNestedQueryParameterMissing": null,
    "unknownCalleeParameter": null
  },
  "error.data.queryAdvanced": {
    "definitionOwnerHistoryMissingOrAmbiguous": null,
    "definitionRevisionMissingOrAmbiguous": null,
    "definitionCallExpansionBudgetExhausted": null,
    "queryRequiresOneProducerNode": null,
    "definitionCallCycle": null,
    "parameterNameCollidesOrInvalidIdentifier": null,
    "requiredParameterMissing": {
      "parameterName": "text"
    },
    "unknownQueryParameter": null,
    "queryPlanExpansionBudgetExhausted": null,
    "unknownCalleeParameter": null,
    "savedCallArgumentShapeMismatch": null,
    "requiredCalleeParameterMissing": null,
    "savedCallTerminalEditNeedsDefinitionValidation": null,
    "unionAllTerminalTypesOrColumnsMismatch": null,
    "unknownRelationOrDirection": null,
    "queryScopeExpansionBudgetExhausted": null,
    "unsupportedLifecycleScope": null,
    "celSourceBudgetExceeded": null,
    "queryProductExpansionBudgetExhausted": null,
    "queryColumnExpansionBudgetExceeded": null,
    "literalFieldIdRequired": null,
    "unknownCanonicalFieldId": null,
    "queryReadClosureBudgetExceeded": null,
    "unknownQueryType": null,
    "unknownRelationId": null,
    "exactDefinitionBaselineMissing": null,
    "parameterShapeMismatch": {
      "parameterName": "text"
    },
    "tagStructureClosureBudgetExhausted": null,
    "frozenQualifiedTagStructureUnavailable": null,
    "tagInSubtreeArityMismatch": null,
    "tagRootRequiresFrozenTypedParameter": null,
    "tagRootRequiresFrozenParameterOrLiteral": null,
    "savedCallArgumentUndecided": null,
    "definitionSchemaBaselineMissingOrAmbiguous": null,
    "definitionSchemaRequiresExplicitMigration": null,
    "hostBudgetExhausted": null,
    "frozenDirectoryBindingMissing": null,
    "terminalScopeMustBeInScanBranches": null,
    "relatedDirectionInvalid": null,
    "unknownRegisteredRelationId": null,
    "relatedRequiresDeclaredNodeIdentities": null,
    "parameterCollidesWithTerminalColumn": null,
    "sortNullPlacementInvalid": null,
    "sortRequiresDeclaredScalarComparator": null,
    "sortInputUndecided": null,
    "consumedFieldDecoderBudgetExhausted": null,
    "tagStructureInputUnavailable": null,
    "temporalExpansionPartial": null,
    "distinctRequiresTypedEqualityKeys": null,
    "distinctKeyUndecided": null,
    "unnestBindingCollidesWithTerminalColumn": null,
    "unnestRequiresArray": null,
    "whereRequiresBooleanResult": null,
    "unknownAggregate": null,
    "countRejectsExpression": null,
    "aggregateExpressionRequired": null,
    "sumRequiresIntegerOrExactDecimal": null,
    "minMaxRequiresScalarComparator": null,
    "duplicateGroupColumn": null,
    "duplicateProjectionColumn": null,
    "unnestInputUndecided": null,
    "filterUndecided": null,
    "groupKeyUndecided": null,
    "aggregateInputUndecided": null,
    "invalidSavedInteger": null,
    "savedQueryRequiresNativeScalars": null,
    "relatedSourceProjectionUnavailable": null,
    "relatedEndpointQualificationUnavailable": null,
    "relatedAssertionUndecided": null,
    "relatedEndpointUnavailable": null,
    "relatedScanCoveragePartial": null,
    "unionRequiresProducer": null
  },
  "error.data.queryNativeProducts": {
    "finalDocumentTitleProducerUnqualified": null,
    "finalHtmlBodyIslandUnsupported": null,
    "finalDocumentTitleProducersDisagree": null
  },
  "error.data.queryProviders": {
    "queryProviderUnavailable": null,
    "queryProviderDependencyBudgetExhausted": null
  },
  "error.data.recurrence": {
    "requiredTextMemberMissing": {
      "memberKey": "text"
    },
    "requiredIntegerMemberMissing": {
      "memberKey": "text"
    },
    "memberRequiresArray": {
      "memberKey": "text"
    },
    "invalidWeekday": null,
    "exactProviderVersionUnavailable": {
      "providerFamily": "text"
    },
    "invalidOccurrenceDate": null,
    "noncanonicalOccurrenceDate": null,
    "recurrenceRequiresCompleteDateOrInstant": null,
    "recurrenceRequiresRecord": null,
    "invalidRecurrenceFrequency": null,
    "recurrenceIntervalOutOfRange": null,
    "recurrenceCountOutOfRange": null,
    "countAndUntilMutuallyExclusive": null,
    "invalidRecurrenceSelector": {
      "selectorKey": "text"
    },
    "invalidWeekdayOrdinal": null,
    "weekdayOrdinalRequiresMonthlyOrYearly": null,
    "invalidWeekStart": null,
    "explicitFoldAndGapPolicyRequired": null,
    "exceptionOnsetRequired": null,
    "duplicateExceptionsForOriginalOnset": null,
    "recurrenceDateInstantDomainsDisagree": null,
    "recurrenceRangeRequiresBoundedStart": null,
    "recurrenceRangeRequiresBoundedExclusiveEnd": null,
    "recurrenceRangeDomainsDisagree": null,
    "recurrenceRangeEmptyOrReversed": null,
    "exceptionRequiresRecord": null,
    "cancelForbidsReplacementData": null,
    "replaceRequiresActualChange": null,
    "invalidExceptionAction": null,
    "exceptionOnsetReplacementDomainsDisagree": null,
    "replacementTitleOrNoteRequiresText": null,
    "invalidReplacementStatus": null,
    "occurrenceRangeCoverageUnavailable": null,
    "occurrenceTemplateDomainsDisagree": null,
    "recurrenceInputByteBudgetExhausted": null,
    "recurrenceBudgetExhausted": null,
    "windowRequiresFiniteEndpoint": null,
    "recurrenceInputsDomainsDisagree": null,
    "replacementTemplateDomainsDisagree": null,
    "windowEmptyOrReversed": null,
    "untilPrecedesDerivedAnchor": null,
    "unboundedWindowRequiresFiniteTermination": null,
    "recurrenceProofBudgetExhausted": null,
    "calendarCoverageExhausted": null,
    "recurrenceByteBudgetExhausted": null,
    "exceptionOnsetOutsideBaseAndRdate": null,
    "recurrenceDecisionBudgetExhausted": null,
    "recurrenceOccurrenceBudgetExhausted": null,
    "recurrenceOutputByteBudgetExhausted": null,
    "recurrenceBudgetRequiresRecord": null,
    "recurrenceBudgetMemberUnknownOrMissing": null,
    "negativeRecurrenceBudget": null,
    "eventExpansionBudgetExhausted": null,
    "eventInputByteBudgetExhausted": null,
    "eventTitleNoteOrStatusInvalid": null,
    "eventOutputByteBudgetExhausted": null,
    "validationUnavailable": null,
    "overlapInvalid": null,
    "overlapUnavailable": null,
    "eventOverlapInvalid": null,
    "eventOverlapUnavailable": null,
    "eventRangeRequired": null
  },
  "error.data.relations": {
    "proposedEdgeCreatesConfiguredCycle": {
      "relationId": "text"
    },
    "targetInventoryAmbiguous": null,
    "sourceAssertionCardinalityExceeded": {
      "relationId": "text"
    },
    "newTargetRequiresExactLiveAdmittedNode": {
      "relationId": "text"
    },
    "cycleAdmissionRequiresCompleteAuthorizedGraph": {
      "relationId": "text"
    },
    "exactAuthorOwnerQualificationUnavailable": null,
    "graphSourceAssertionUnavailable": null,
    "completeAuthorizedGraphConstraintScopeUnavailable": null,
    "graphConstraintSourceClosureUnavailableOrOverBudget": null,
    "proposedControlProjectionUnavailable": null,
    "invalidAuthorField": {
      "relationId": "text"
    },
    "authorFieldUnavailable": {
      "relationId": "text"
    },
    "relationTargetNotRefString": {
      "relationId": "text"
    },
    "selfRelationForbidden": {
      "relationId": "text"
    },
    "targetQualificationUnavailable": {
      "relationId": "text"
    },
    "targetTypeClosureUnavailable": {
      "relationId": "text"
    },
    "targetTypeIncompatible": {
      "relationId": "text"
    }
  },
  "error.data.schema": {
    "schemaInstallationByteBudgetExceeded": null,
    "duplicateType": {
      "typeToken": "text"
    },
    "unknownType": {
      "typeToken": "text"
    },
    "valueSemanticMismatch": {
      "valuePath": "text",
      "semantic": "text"
    },
    "unknownEnumValue": {
      "valuePath": "text"
    },
    "listCardinalityMismatch": {
      "valuePath": "text"
    },
    "arrayExpected": {
      "valuePath": "text"
    },
    "recordExpected": {
      "valuePath": "text"
    },
    "unionRequiresExactlyOneBranchMember": null,
    "unionTagMissing": null,
    "unionTagAmbiguous": null,
    "unionNativeDomainNoMatch": null,
    "unionNativeDomainAmbiguous": null,
    "invalidUnionDiscriminator": null,
    "unsupportedSchemaVersion": null,
    "typeAliasUnresolved": null,
    "fieldKeyReserved": null,
    "fieldDefaultPolicyRequired": null,
    "nativeDefaultSourceRequired": null,
    "nativeCreationDefaultInvalidOrUnavailable": null,
    "unknownFieldDefaultPolicy": null,
    "typeFieldUnresolved": null,
    "conflictingTypeMissing": null,
    "typeConflictAsymmetric": null,
    "typeValidatorReadsOutsideRequiresClosure": null,
    "unknownBuiltinImplementation": null,
    "builtinAbiMismatch": null,
    "invalidProviderBudget": null,
    "duplicatePublicTemporalFunctions": null,
    "duplicateProviderKeyVersionInFamily": null,
    "validatorProviderMissing": null,
    "validatorOperationUnregistered": null,
    "validationSignatureUnregistered": null,
    "relationSourceTypeMissing": null,
    "relationFieldNotOwnedBySourceType": null,
    "relationFieldMissing": null,
    "relationShapeContractMismatch": null,
    "relationPolicyOrSymmetricInverseInvalid": null,
    "relationTargetTypeIdsRequired": null,
    "relationTargetTypeUnresolved": null,
    "unknownRelationTargetPolicy": null,
    "seriesCalendarProviderMissing": null,
    "seriesZoneProviderMissing": null,
    "unsupportedSeriesRuleOrProviderFamily": null,
    "unknownSeriesKindsOrMultiplicity": null,
    "invalidSeriesSubtreeRoot": null,
    "unknownSeriesScope": null,
    "typeRequiresDepthBudgetExceeded": null,
    "typeRequiresCycle": null,
    "requiredTypeMissing": null,
    "shapeUseDepthBudgetExceeded": null,
    "shapeUseCycle": null,
    "shapeDefinitionMissing": null,
    "unknownScalarCodec": null,
    "enumEmpty": null,
    "invalidListCardinality": null,
    "unknownRecordPolicy": null,
    "recordValidatorReadsOutsideLocalShape": null,
    "unionVariantsRequired": null,
    "memberDiscriminatorVariantCountMismatch": null,
    "memberDiscriminatorRequiresRecordVariants": null,
    "unionBranchDiscriminatorMustBeRequired": null,
    "taggedUnionRequiresRecords": null,
    "unionTagMustBeRequiredMember": null,
    "unionTagsRequireFixedEnums": null,
    "unionTagsOverlapOrNotFixed": null,
    "recordPresenceVariantsMalformed": null,
    "presenceBranchRequiresRecord": null,
    "recordPresenceDiscriminatorOverlaps": null,
    "unknownConstraintValidator": null,
    "validatorInputSlotsMismatch": null,
    "validatorParametersMismatch": null,
    "validatorParameterTypesOrRangesMismatch": null,
    "unknownValidatorContext": null,
    "constraintFieldUnresolved": null,
    "schemaMemberPathUnresolved": null,
    "unionPathUnresolved": null,
    "schemaPathTypeMismatch": null,
    "relationAssertionPathUnresolved": null,
    "relationPathRequiresExactNodeRefSlot": null,
    "providerDataKindMissing": null,
    "providerDataKindMismatch": null,
    "unknownProviderData": null,
    "invalidGregorianCoverage": null,
    "unitTableUnitsRequired": null,
    "unitDefinitionInvalidOrDuplicate": null,
    "providerKeyVersionRequiresExactNonemptyStrings": null,
    "calendarTableEpochDateRequired": null,
    "calendarTableFiniteYearsRequired": null,
    "calendarTableYearRequiresInteger": null,
    "calendarTableYearsMustBeConsecutive": null,
    "calendarYearOrderedMonthsRequired": null,
    "monthNumberMustBePositive": null,
    "monthLeapFlagRequiresBoolean": null,
    "monthDaysMustBePositive": null,
    "duplicateTableMonthNumberAndLeap": null,
    "calendarTableCumulativeOverflow": null,
    "calendarTableEpochCoverageOverflow": null,
    "zoneCoverageStartRequired": null,
    "zoneCoverageEndRequired": null,
    "zoneCoverageMustBeOrdered": null,
    "invalidInitialZoneOffset": null,
    "zoneTransitionsRequired": null,
    "zoneTransitionInstantRequired": null,
    "zoneTransitionsOrderCoverageOrBoundsInvalid": null,
    "validatorMissing": null,
    "integerOutOfRange": null,
    "decimalOutOfRange": null,
    "invalidExactDecimal": null,
    "customCodeRequiresCustomText": null,
    "invalidMonthDay": null,
    "unknownUnit": null,
    "measurementUnitDimensionMismatch": null,
    "negativePrecision": null,
    "validationOperationUnavailable": null,
    "configurationMembersUnknownOrMissing": null,
    "identifierDuplicateOrEmpty": {
      "identifierKind": "text"
    },
    "invalidInteger": null,
    "invalidFloat": null,
    "invalidDuration": null,
    "explicitSameTypeComparatorRequired": null,
    "typesConflict": {
      "typeId": "text",
      "conflictingTypeId": "text"
    },
    "requiredRecordMemberAbsent": {
      "valuePath": "text",
      "memberKey": "text"
    },
    "unknownRecordMember": {
      "valuePath": "text",
      "memberKey": "text"
    },
    "requiredCoreFieldOrContextSnapshotMissing": null,
    "unionValueInvalidAtPath": {
      "path": "text"
    },
    "validatorRejected": {
      "validator": "text"
    },
    "jsonKeyDuplicate": {
      "key": "text"
    },
    "jsonNumberNonfinite": null
  },
  "error.data.tagForest": {
    "tagRegistryUnsupportedOrOversized": null,
    "tagDeclarationInvalidOrDuplicate": null,
    "tagParentMissing": null,
    "tagCannotParentItself": null,
    "tagParentChainCycle": null,
    "tagRootUnavailable": null,
    "tagCandidateUnavailable": null
  },
  "error.data.tagRemap": {
    "celSourceBudgetExceeded": null,
    "celTagRefExactSourceRangeMissing": null,
    "celLiteralRangeUnavailableOrAmbiguous": null,
    "sourceWorkspaceTagRefImportMappingIncomplete": null,
    "celReadbackFailed": null
  },
  "error.data.temporal": {
    "requiredTextMemberMissing": {
      "memberKey": "text"
    },
    "gregorianYearOutsideInstalledBounds": null,
    "invalidGregorianCivilDate": null,
    "civilDateOverflow": null,
    "periodEndpointOutsideGregorianCoverage": null,
    "nonemptyTextMemberRequired": {
      "memberKey": "text"
    },
    "seriesPolicyUnavailable": null,
    "periodKindOrRuleConflictsWithPolicy": null,
    "seriesCalendarProviderUnavailable": null,
    "seriesZoneProviderUnavailable": null,
    "periodCalendarZoneKeysConflictWithPolicy": null,
    "periodProviderVersionsUnavailableUnderPolicy": null,
    "calendarPeriodExecutorUnavailable": null,
    "gregorianPeriodKeyRequiresCanonicalAscii": null,
    "invalidDayPeriodKey": null,
    "noncanonicalDayKey": null,
    "isoWeekKeyFormatRequired": null,
    "invalidWeekYear": null,
    "invalidIsoWeek": null,
    "noncanonicalIsoWeekKey": null,
    "invalidIsoWeekIncludingWeek53": null,
    "monthKeyFormatRequired": null,
    "invalidYear": null,
    "invalidMonth": null,
    "noncanonicalMonthKey": null,
    "quarterKeyFormatRequired": null,
    "invalidQuarter": null,
    "noncanonicalQuarterKey": null,
    "invalidYearKey": null,
    "noncanonicalYearKey": null,
    "unknownPeriodKind": null,
    "periodOutsideInstalledCalendarCoverage": null,
    "instantOutsideSupportedBounds": null,
    "instantArithmeticOverflow": null,
    "instantRequiresKnownExplicitOffset": null,
    "instantRequiresRfc3339Separator": null,
    "invalidInstantCivilDate": null,
    "instantDateOutsideGregorianBounds": null,
    "instantOffsetMissing": null,
    "invalidInstantOffset": null,
    "invalidOffsetHour": null,
    "invalidOffsetMinute": null,
    "invalidFractionalSeconds": null,
    "invalidInstantClock": null,
    "invalidInstantClockOrLeapSecond": null,
    "leapSecondsUnsupported": null,
    "instantOverflow": null,
    "invalidCivilDate": null,
    "civilDateOutsideGregorianBounds": null,
    "calendarDateCalendarAbsent": null,
    "calendarDateVersionAbsent": null,
    "calendarDatePrecisionAbsent": null,
    "calendarDateYearAbsent": null,
    "precisionDateComponentTypeMismatch": null,
    "exactCalendarProviderUnavailable": null,
    "precisionMemberMismatch": null,
    "calendarYearOverflow": null,
    "calendarCoverageUnavailable": null,
    "gregorianLeapMonthUnsupported": null,
    "invalidDay": null,
    "calendarTableEpochUnavailable": null,
    "calendarTableUnavailable": null,
    "invalidCalendarTableMonths": null,
    "calendarTableDayOverflow": null,
    "invalidCalendarMonthLength": null,
    "dayOutsideCalendarMonth": null,
    "calendarCoverageOverflow": null,
    "dateOutsideFiniteCalendarCoverage": null,
    "calendarExecutorUnavailable": null,
    "temporalEndpointTypeUnsupported": null,
    "civilInstantMixingRequiresConversion": null,
    "coarseCrossCalendarDayBasisUnavailable": null,
    "mixedPrecisionOrderUndecided": null,
    "intervalRequiresRecord": null,
    "duringAbsentEndpointsUnknown": null,
    "rangeRequiresFiniteEndpoint": null,
    "temporalIntervalEmptyOrReversed": null,
    "intervalEndpointOrderUndecided": null,
    "temporalBoundaryProofUndecided": null,
    "openOrUnknownDurationHasNoImplicitNow": null,
    "durationRequiresEqualGrainOrFullDayBasis": null,
    "temporalDurationDomainsDisagree": null,
    "civilDayOverflowOrInvalidDate": null,
    "nextCivilDayRequiresCompleteDate": null,
    "periodKindConflictsWithSeriesPolicy": null,
    "periodSelectionRequiresFullGregorianDate": null,
    "invalidPeriodSelectionDate": null,
    "noncanonicalPeriodSelectionDate": null,
    "invalidCalendarYear": null,
    "calendarMonthsUnavailable": null,
    "invalidCalendarMonthNumber": null,
    "invalidCalendarMonthLeapFlag": null,
    "calendarTableCoverageUnavailable": null,
    "invalidTablePeriodKey": null,
    "noncanonicalTablePeriodKey": null,
    "tableWeekKeyFormatRequired": null,
    "periodKeyOverflow": null,
    "tableYearKeyFormatRequired": null,
    "invalidTableQuarter": null,
    "quarterKeyOverflow": null,
    "invalidTableMonthOrdinal": null,
    "invalidTableDay": null,
    "tableKeyKindMismatch": null,
    "periodOutsideCalendarTableCoverage": null,
    "periodStepOverflow": null,
    "periodStepCoverageUnavailable": null,
    "invalidTableQuarterStart": null,
    "zoneExecutorUnavailable": null,
    "zoneTableCoverageUnavailable": null,
    "zoneOffsetUnavailable": null,
    "zoneTableTransitionsUnavailable": null,
    "invalidZoneTransition": null,
    "invalidZoneOffset": null,
    "zoneCoverageUnavailable": null,
    "zoneConversionOverflow": null,
    "localGregorianCoverageUnavailable": null,
    "explicitFoldPolicyRequired": null,
    "completeLocalTimeProofCoverageUnavailable": null,
    "periodMidnightInZoneGap": null,
    "exactZoneProviderVersionUnavailable": null,
    "toCivilRequiresExactInstant": null,
    "fractionalLocalTimeNeedsExactRecurrenceContext": null,
    "explicitGapSkipRequired": null,
    "toInstantRequiresNativeLocalDatetime": null,
    "invalidLocalDatetime": null,
    "noncanonicalLocalDatetime": null
  },
  "error.data.json": {
    "invalid": null
  },
  "hostedCitationState": {
    "proposalDraftMismatch": null,
    "proposalRangeMissing": null,
    "proposalChangesOutsidePatch": null
  },
  "hostedContentImportState": {
    "originalBytesInvalid": null,
    "originalBytesIncomplete": null,
    "inspectionOriginalMismatch": null,
    "inspectionFieldConflicts": null,
    "originalOperationMustBeResolved": null,
    "fixedTargetUnavailable": null,
    "inspectExactCurrentOriginal": null,
    "receiptMismatch": null,
    "planCommitEligibilityMissing": null,
    "originalFactsChanged": null,
    "recoveryUnparseable": null,
    "originalRequestInvalid": null,
    "confirmationRequestInvalid": null
  },
  "hostedDraftCache": {
    "recoveryUnreadable": null
  },
  "hostedHistoryState": {
    "restoreReceiptMismatch": null,
    "restoreBasisMissing": null,
    "committedReceiptMismatch": null,
    "committedStatusCannotRegress": null,
    "committedResultIncomplete": null,
    "uncommittedResultRejected": null
  },
  "hostedLinkState": {
    "receiptBasisMismatch": null,
    "draftNotEligible": null,
    "proposalRangeMissing": null,
    "proposalEncodingRangeMismatch": null,
    "proposalChangesOutsideSelection": null
  },
  "hostedLibraryState": {
    "receiptRoleOrOperationMismatch": null,
    "originalFactsChanged": null,
    "previewSourceOrPlanMissing": null,
    "previewOriginalSourceMismatch": null,
    "originalControlNotWritable": {
      "p0": "text"
    },
    "controlRecoveryInvalid": {
      "p0": "text"
    },
    "checkOriginalControlChoice": {
      "p0": "text"
    },
    "originalControlNumberInvalid": {
      "p0": "text"
    },
    "basisOrOperationUnverified": null,
    "sourceAndControlsBothChanged": null,
    "noConfigurationChanges": null,
    "jsonIncomplete": null,
    "recoveryUnparseable": null,
    "recoveryRoleMismatch": null
  },
  "hostedMediaImportState": {
    "collectionAuthorityMissing": null,
    "originalBytesIncomplete": null,
    "sizeLimitExceeded": null,
    "collectionImportNotPermitted": null,
    "originalOperationMustBeResolved": null,
    "resourceNameOrBytesIncomplete": null,
    "receiptMismatch": null,
    "originalFactsChanged": null,
    "previewOriginalMissing": null,
    "locationReceiptInvalid": null,
    "recoveryUnparseable": null,
    "originalRequestUnparseable": null
  },
  "hostedMediaState": {
    "catalogIdentityMissing": null,
    "exactResourceDeliveryMissing": null,
    "metadataUnavailable": null,
    "pixelDimensionsUnavailable": null,
    "pdfPageCoordinatesUnavailable": null,
    "mediaClockIntegerMissing": null,
    "ticketPurposeExpiryDigestMissing": null,
    "readResourceMetadataMismatch": null,
    "chunkTicketMismatch": null,
    "chunkLengthIncomplete": null,
    "stableReferenceRequired": null,
    "linkExactRevisionMismatch": null,
    "resolvedReferenceMismatch": null,
    "exactLinkedLocationUnavailable": null,
    "annotationWriteNotPermitted": null,
    "selectValidExactMediaTarget": null,
    "targetResourceBasisMismatch": null
  },
  "hostedRegistryState": {
    "selectAuthorizedDirectorySlot": null,
    "completeTagRegistryUnavailable": null,
    "originalTagUnavailable": null,
    "tagRenameUnavailable": null,
    "parentUnavailableOrDescendant": null,
    "tagCreationUnavailable": null,
    "tagMovePermissionMissing": null,
    "receiptOperationMismatch": null,
    "originalPlanIdChanged": null,
    "committedCannotReplay": null,
    "previewInvalid": null,
    "parentPreviewInvalid": null,
    "targetCommittedEligibilityMissing": null
  },
  "hostedNavigationState": {
    "stableNoteAddressRequired": null,
    "fragmentEncodingInvalid": null,
    "fragmentLabelInvalid": null,
    "targetRecoveryUnreadable": null,
    "targetSaveUnverified": null,
    "fragmentReceiptDraftMismatch": null,
    "labelMainSourceRangeMissing": null
  },
  "hostedOfficeState": {
    "importInputIncomplete": null,
    "importFormatOptionsMismatch": null,
    "captionOriginalIdentityMissing": null,
    "outputReceiptRequestMismatch": null,
    "artifactCannotReturnToPending": null,
    "originalOutputFileChanged": null,
    "outputArtifactOrLossesMissing": null,
    "confirmedOutputCannotReplacePrepared": null,
    "importReceiptMismatch": null,
    "originalImportPlanChanged": null,
    "importPlanOrLossesMissing": null,
    "committedImportCannotReplay": null,
    "downloadArtifactMismatch": null,
    "downloadEncodingInvalid": null,
    "downloadLengthIncomplete": null
  },
  "hostedBackupState": {
    "receiptMismatch": null,
    "originalFactsChanged": null,
    "artifactUnconfirmed": null,
    "recoveryUnparseable": null,
    "confirmationRequestUnparseable": null,
    "chunkArtifactMismatch": null,
    "chunkMissingOrNoProgress": null
  },
  "hostedDefinitionState": {
    "exactDraftPatchMissing": null,
    "originalOrUtf16Mismatch": null,
    "patchProposalMismatch": null,
    "receiptIdOrDraftMismatch": null,
    "originalReceiptMismatch": null
  },
  "hostedQueryState": {
    "scopeRecoveryInvalid": null,
    "outerScopeMustStayDefault": null,
    "recycleScopeReadNotPermitted": null,
    "originalDirectoryUnavailable": {
      "p0": "text"
    },
    "directoryLifecycleMismatch": null,
    "providerRecoveryFingerprintMissing": null,
    "originalChoiceUnavailable": {
      "p0": "text",
      "p1": "text"
    },
    "seriesPolicy": null,
    "resultColumnsOrScopeMissing": null,
    "frozenIdOrColumnsMismatch": null,
    "rowProjectionOrNavigationMissing": null
  },
  "hostedDraftState": {
    "authorizedIdentityMismatch": null,
    "authorizationVersionInvalid": null,
    "definitionReservationLimit": null
  },
  "hostedStructureState": {
    "catalogScopeMissing": null,
    "sourceActionEligibilityMissing": null,
    "targetFixedSlotMissing": null,
    "templateDescriptionUnavailable": null,
    "originalOperationMustBeResolved": null,
    "sourceActionNotPermitted": null,
    "selectAuthorizedFixedSlot": null,
    "restoreOriginalRecycleIdRequired": null,
    "propertyOriginalIncomplete": null,
    "typeOrPropertyFormNotPermitted": null,
    "selectAvailableTemplate": null,
    "templateParametersIncompleteJson": null,
    "templateParametersObjectRequired": null,
    "receiptObjectOrIdMismatch": null,
    "originalFactsChanged": null,
    "exactPlanPreviewMissing": null,
    "recoveryUnparseable": null,
    "originalRequestUnrecoverable": null,
    "commitRequestUnrecoverable": null
  },
  "captureDraftState": {
    "originalEncodingInvalid": null,
    "utf16Incomplete": null,
    "receiptDraftRevisionMismatch": null,
    "originalRequestUnrecoverable": null,
    "persistenceUnconfirmed": null
  },
  "outputState": {
    "noCancellableConversion": null,
    "originalOutputPending": null,
    "finishOriginalBeforeGenerating": null,
    "generationReceiptMismatch": null,
    "generationFailedInputRetained": null,
    "outputProcessingKeepRequest": null,
    "fileStateUnrecognized": null,
    "exactFileInformationMissing": null,
    "viewExactPreviewFirst": null,
    "acceptOutputLossesFirst": null,
    "confirmationPreviewMismatch": null,
    "confirmSameFileFirst": null,
    "downloadBytesMismatch": null,
    "bibliographyConflictStatusIncomplete": null,
    "originalImportUnconfirmed": null,
    "selectOriginalLocationOrCheckResult": null,
    "importPreparationFailed": null,
    "originalImportProcessing": null,
    "importPreviewMismatch": null,
    "viewImportPlanFirst": null,
    "acceptImportLossesFirst": null,
    "importIncomplete": null,
    "actualImportReceiptMissing": null
  },
  "historyState": {
    "timeUnknown": null,
    "returnOriginalNote": null,
    "restoreWriteNotPermitted": null,
    "resolveOriginalSaveFirst": null,
    "noteIdentityMismatch": null,
    "exactOlderVersionUnavailable": null,
    "exactReadOnlySourceMissing": null,
    "selectSavedVersion": null,
    "savedComparisonBasisUnavailable": null,
    "resolveOriginalRestoreFirst": null,
    "preparationBasisChanged": null,
    "diskAndEditingBasisDiffer": null,
    "restoreAlreadySent": null,
    "continueSameRestore": null,
    "viewRestorePreview": null,
    "confirmationBasisChanged": null,
    "explicitlyKeepUnsavedDraft": null,
    "noRetryableRestore": null,
    "committedResultUndeliverable": null,
    "restoreReceiptIncomplete": null,
    "queryReceiptMismatch": null,
    "committedLaterStatusMismatch": null,
    "laterReceiptSaveMismatch": null,
    "committedSaveReceiptInvalid": null,
    "committedReceiptIncomplete": null,
    "resultCommitReceiptMismatch": null,
    "committedDeliveryUnavailable": {
      "p0": "text"
    },
    "queryOriginalRestoreResult": null,
    "completionNotDelivered": null,
    "noQueryableRestore": null,
    "terminationReceiptMismatch": null,
    "terminationUnconfirmed": null,
    "finishCommittedDeliveryRequired": null
  },
  "mediaTargetState": {
    "exactResourceRequired": null,
    "exactClockIntegersRequired": null,
    "clockRangeInvalid": null,
    "timeDenominatorInvalid": null,
    "intervalOutsideDuration": null,
    "pdfIndexInvalid": null,
    "dimensionsRectangleRequired": null,
    "rectangleIntegerPixelsRequired": null,
    "rectangleOutsideDimensions": null
  },
  "contentsState": {
    "authorOrderRecordBudget": null,
    "authorOrderRecordMismatch": null
  },
  "originalOperation": {
    "requestIdMissing": null,
    "endedInputRetained": null,
    "receiptUnconfirmed": null,
    "awaitingConfirmation": null,
    "deliveryErrorInvalid": null,
    "applicableCommittedReceiptRequired": null
  },
  "recognitionState": {
    "receiptPlanMismatch": null,
    "recoveryUnconfirmed": null,
    "currentIdentityUnavailable": null,
    "originalIdentityUnavailable": null,
    "responseOriginalMismatch": null,
    "checkOriginalImportFirst": null,
    "originalImportUnavailable": null,
    "finishReviewAndOperationFirst": null,
    "queryPlanAcceptLossesFirst": null,
    "originalOperationNotEnded": null
  },
  "recoveryTextCache": {
    "recordUnreadable": null,
    "updatedByAnotherPage": null
  },
  "sessionState": {
    "syncDiskAndLocationChanged": null
  },
  "sourceInputOrigin": {
    "overlappingIdentity": null,
    "saveUnverifiedBaselineFrozen": null,
    "saveReceiptMismatch": null,
    "recoveryBaselineLengthMismatch": null,
    "nativeChangesUnmapped": null,
    "originalBaselineRangeInvalid": null
  },
  "syncState": {
    "adoptionLibraryMismatch": null,
    "resolveRetainedOperationFirst": null,
    "lookupIdMismatch": null,
    "resolveOriginalSyncFirst": null,
    "possiblyExecutedCannotReprepare": null,
    "prepareResponseMismatch": null,
    "responseOtherOperation": null,
    "statusPreparationMismatch": null,
    "readCheckOriginalPreparation": null,
    "receiptPreparationMismatch": null,
    "originalMayHaveEffect": null,
    "checkOriginalPreparedState": null,
    "cancellationResultMismatch": null
  },
  "tagNavigationState": {
    "recoveryMismatch": null,
    "originalUnconfirmed": {
      "p0": "text"
    },
    "cancellationReceiptMismatch": null,
    "cancellationPlanStateMissing": null,
    "cancellationUnconfirmed": {
      "p0": "text"
    }
  },
  "processingSettingsState": {
    "localeCodeFormat": null,
    "languageCountLimit": null,
    "ruleScopeRequired": null,
    "ruleScopeCodeInvalid": null,
    "universalRuleCannotRestrictLocale": null,
    "dependencyIdentityVersionRequired": null,
    "settingsShapeInvalid": null,
    "processingLanguageInvalid": null,
    "oldRuleScopeUnconfirmed": null,
    "universalScope": null,
    "scopeUnknown": null,
    "dependencySuffix": {
      "p0": "text"
    }
  },
  "recognitionReview": {
    "blockIdentityOrTextInvalid": null,
    "suggestedOrderMismatch": null,
    "candidateExactValueMissing": null,
    "fieldUnknown": null,
    "selectCandidateBeforeEditing": null,
    "tableCandidateMissing": null,
    "tableSourceMissing": null,
    "tableTextBlocksShared": null,
    "tableBlocksMismatch": null,
    "backendScore": {
      "p0": "text"
    },
    "confidenceUnknown": null,
    "pageInputRequired": null,
    "pageFormatInvalid": null,
    "pageRangeInvalid": null,
    "duplicatePage": null,
    "regionInvalid": null
  },
  "authoringAssets": {
    "moduleWriteNotPermitted": null,
    "moduleOwnerOrAuthorityChanged": null,
    "moduleOwnerMissing": null,
    "moduleRecoveryOwnerMismatch": null
  },
  "authoringPanels": {
    "annotationCursorRequired": null,
    "annotationBasisChanged": null,
    "numberingBasisChanged": null,
    "nativeNumberingMapNotReady": null,
    "reopenNumberingAfterContextChange": null,
    "bodyWriteNotPermitted": null,
    "headingProjectionNotReady": null,
    "numberingPreviewUnproven": null,
    "previewExactNumberingFirst": null,
    "personalNumberingIdentityMissing": null,
    "personalNumberBadge": {
      "p0": "text"
    },
    "personalNumberAria": {
      "p0": "text"
    }
  },
  "endnoteModule": {
    "originalRecordUnverifiable": null,
    "receiptMismatch": null,
    "originalFactsChanged": null,
    "ownerOrCollectionMissing": null,
    "authorityOrDependencyChanged": null,
    "recoveryPersistenceFailed": null,
    "retainedOperationBasisMismatch": null,
    "originalOperationChecking": null,
    "bundledModuleUnverified": null,
    "resourceCatalogIncomplete": null,
    "locationOwnerAmbiguous": null,
    "resourceCoveragePartial": null,
    "existingModuleBytesUnverified": null,
    "differentContentAtLocation": null,
    "originalCheckedResourceUnavailable": null,
    "sameNameResourceNotOriginal": null,
    "existingModuleReadPermissionMissing": null,
    "planNotCommittableOrLossy": null,
    "originalInstallNotRegistered": null,
    "originalInstallUnconfirmed": null,
    "newOperationIdUnavailable": null,
    "originalByteDigestMismatch": null,
    "bundledVersionChanged": null,
    "noCancelledOriginalInstall": null,
    "originalNotExplicitlyCancelled": null,
    "noRetryableInstall": null,
    "originalInputUnverified": null,
    "bundledModuleChanged": null,
    "explicitEndUnavailable": null
  },
  "everydayState": {
    "navigationRecordChanged": null
  },
  "everydayWriting": {
    "writableSessionRequired": null,
    "paragraph": null,
    "unorderedList": null,
    "orderedList": null,
    "cursorInsertionDescription": null,
    "installedSchemaDescription": null,
    "menuBodyBasisChanged": null,
    "uniqueRootBlockMissing": null,
    "levelOneHeading": null,
    "unorderedListItem": null,
    "orderedListItem": null,
    "convertCurrentBlock": {
      "p0": "text"
    },
    "rootBlockCursorDescription": null,
    "moveBlockUp": null,
    "moveBlockDown": null,
    "moveBlockDescription": null,
    "selectRootBlockFirst": null
  },
  "fontReadiness": {
    "fontApiUnavailable": null,
    "manifestTimeout": null,
    "manifestInvalid": null,
    "manifestReadFailed": {
      "p0": "text"
    },
    "fontParametersUnconfirmed": null,
    "fontNotDelivered": {
      "p0": "text"
    },
    "fontAddressMismatch": {
      "p0": "text"
    },
    "webNativeManifestMismatch": {
      "p0": "text"
    },
    "mathTableUnconfirmed": null,
    "fontLoadTimeout": {
      "p0": "text"
    },
    "fontNotLoaded": {
      "p0": "text"
    },
    "fontLoadFailed": {
      "p0": "text",
      "p1": "text"
    },
    "manifestHttpFailure": {
      "p0": "integer"
    }
  },
  "mediaSelection": {
    "resourceIdentityChanged": null,
    "exactPdfPageUnavailable": null
  },
  "noteInputRecovery": {
    "title": null,
    "description": null,
    "retainedNewInput": null,
    "restoreForEditing": null,
    "restoredIndependentInput": null,
    "copyRetainedInput": null,
    "selectedUseSystemCopy": null,
    "copiedInputRetained": null,
    "retrievedRemoveRecord": null
  },
  "pagedPreview": {
    "pdfDataInvalid": null,
    "pdfDecodeFailed": null,
    "pdfUnsupportedOrOversized": null,
    "draftPdfAria": null,
    "downloadPdf": null,
    "openPdfPrint": null,
    "openPdfPrintTitle": null,
    "viewerPrintHint": null,
    "nativeDraftPdfTitle": null,
    "compilingNativeDraft": null,
    "draftChangedAwaitingResult": null,
    "resultStaleAwaitingCurrent": null,
    "previewUnavailableDetail": {
      "p0": "text"
    },
    "draftPdfUnavailable": null,
    "pageCountInvalid": null,
    "nativeDraftPdfRevisionTitle": {
      "p0": "integer",
      "p1": "integer"
    },
    "viewerControlsHint": null,
    "basisChangedRecompile": null,
    "draftPageSummary": {
      "p0": "integer"
    },
    "compilingCurrentDraft": null,
    "previewNotReady": null
  },
  "relationshipGraphState": {
    "treeOrRootUnavailable": null
  },
  "sourceStyle": {
    "pendingTitle": null,
    "currentTitle": null,
    "notReadyTitle": null
  },
  "tableClipboard": {
    "textBudgetExceeded": null,
    "textAfterClosingQuote": null,
    "cellBudgetExceeded": null,
    "quoteUnclosed": null,
    "rectangularTableRequired": null,
    "htmlBudgetExceeded": null,
    "singleNonNestedTableRequired": null,
    "contentOutsideTable": null,
    "htmlNonTextObjects": null,
    "htmlUnsupportedStructure": null,
    "htmlEmptyOrOversized": null,
    "htmlSpanInvalid": null,
    "htmlSpansOverlap": null,
    "htmlCellBudgetExceeded": null,
    "htmlMissingCells": null,
    "htmlFormattingLoss": null
  },
  "writingState": {
    "nativeMapMissing": null,
    "nativeByteUtf16Mismatch": null,
    "proposalDraftMismatch": null,
    "nativeSelectionInvalid": null,
    "nativeTextRangeMismatch": null,
    "nativeParagraphBoundaryMismatch": null,
    "nativeStructureRangeMismatch": null,
    "tableTsvColumnsMismatch": null,
    "tableCellLimit": null,
    "inputPersistenceUnconfirmed": null,
    "sourceChangedCopyBeforeMerge": null,
    "noteChangedOldOperationNotOpened": null,
    "waitCurrentNativeMap": null,
    "noteChangedDuringPreparation": null,
    "newInputDuringPreparation": null,
    "tableSourceChanged": null,
    "readOnlySwitchEditingView": null,
    "mapUpdatingUseSource": null,
    "draftChangedOldProposalNotApplied": null,
    "sharedDraftRejectedNativeResult": null,
    "objectChangedOldActionNotRun": null,
    "otherStructureChangeBusy": null,
    "nativeResultPreviewMismatch": null,
    "recoveryProposalDraftMismatch": null,
    "sessionClosed": null,
    "uniqueNativeTextRangeMissing": null,
    "finishTextRegionFirst": null,
    "textInputTargetChanged": null,
    "compositionPendingTextRetained": null,
    "laterInputRetainedStructureChanged": null,
    "sourceChangedDuringWriteback": null,
    "intermediateInputWrittenLaterRetained": null,
    "textEntryExpired": null,
    "listItemChanged": null,
    "safeBodyInsertionMissing": null,
    "selectionSourceUnproven": null,
    "selectTextBeforeFormatting": null,
    "sessionClosedPendingActionNotApplied": null
  },
  "libraryCreation": {
    "nativeLocaleParameterUnproven": null,
    "nativeLocaleCodeInvalid": null,
    "nativeParameterOverlap": null,
    "initialStyleUnparseable": null,
    "originalResultUnconfirmed": null,
    "readInitialStyleOrConfirmOriginal": null,
    "newAbsolutePathRequired": null,
    "presetQueryUnavailable": null,
    "previewCreationFirst": null,
    "receiptOperationMismatch": null,
    "noOriginalToCheck": null,
    "checkAllowedRecoveryAction": null,
    "originalCannotEnd": null,
    "resultNotChecked": null,
    "recoveryOperationMismatch": null,
    "otherWindowRetainsOriginal": {
      "p0": "text"
    },
    "dialogLabel": null,
    "newLibraryPath": null,
    "initialDocumentLanguage": null,
    "initialDocumentRegion": null,
    "initialRootContent": null,
    "rootModeNone": null,
    "rootModeBlank": null,
    "rootModeQueries": null,
    "rootTitle": null,
    "selectInitialQueries": null,
    "initialQueryAria": {
      "p0": "text"
    },
    "originalChoicesRetainedSuffix": {
      "p0": "text"
    },
    "previewCreation": null,
    "checkPathAndLayoutDefaults": null,
    "viewOriginalRecovery": null,
    "endUnstartedOriginal": null,
    "confirmSameCreation": null,
    "newRootPreview": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "untitled": null,
    "rootIdentityDescription": null,
    "initialSchemaDescription": null,
    "advancedNativeInitialStyle": null,
    "originalOperation": {
      "p0": "text"
    },
    "nativeLocaleDefaultsDescription": null,
    "recoveryRecordUnparseable": null,
    "originalOperationStatus": {
      "p0": "text",
      "p1": "text"
    },
    "keepStateEndOriginal": null,
    "verifyOriginalWrittenContents": null,
    "continueOnlyMissingParts": null,
    "createLibraryDescription": null,
    "documentLanguage": null,
    "documentRegion": null,
    "originalReceiptInvalid": null,
    "deliveryErrorInvalid": null,
    "committedDeliveryPendingPrefix": null,
    "committedStatusMismatch": null,
    "recoveryProtocolInvalid": null
  },
  "libraryTrash": {
    "restoreUnsupportedContent": null,
    "resolveOriginalBeforeNew": null,
    "locationAndNameRequired": null,
    "preparingExactChanges": null,
    "prepareRequestMismatch": null,
    "checkLocationAndAllChanges": null,
    "originalRequestRetainedSuffix": null,
    "noConfirmablePreparedRestore": null,
    "executingConfirmedRestore": null,
    "checkingOriginalResult": null,
    "statusOtherOperation": null,
    "originalPrepareIdChanged": null,
    "originalStillPrepared": null,
    "originalPreparationFound": null,
    "failureOriginalRecordRetained": {
      "p0": "text"
    },
    "restoredOpenInformationUnavailable": null,
    "restoredOpened": null,
    "restoredOpenIncomplete": {
      "p0": "text"
    },
    "resultRequestMismatch": null,
    "resultPreparedMismatch": null,
    "restoreComplete": null,
    "restoreNotApplied": null,
    "restoreUnconfirmedNoRepeat": null,
    "resultUnknownSuffix": null,
    "title": null,
    "description": null,
    "readingRecords": null,
    "confirmedOriginalRestore": null,
    "restorePreview": null,
    "restoreNameSummary": {
      "p0": "text"
    },
    "targetParentSummary": {
      "p0": "text"
    },
    "pendingOtherLibrary": {
      "p0": "text"
    },
    "fileChangeCount": {
      "p0": "integer"
    },
    "changeRestoreTo": null,
    "changeRestoreCopyTo": null,
    "changeMoveTo": null,
    "changeRename": null,
    "changeMoveOutRecycle": null,
    "changeRestoreContentTo": null,
    "changeFallback": null,
    "cancelPreparation": null,
    "executeConfirmedOriginal": null,
    "confirmRestore": null,
    "openRestoredNote": null,
    "noReadableRecords": null,
    "recordsReadIncomplete": null,
    "refreshRecords": null,
    "committedStatusCannotRegress": null,
    "statusContractMismatch": null,
    "originalEnded": null
  },
  "stylePanel": {
    "unresolvedDraftCannotReread": null,
    "sourceEditedControlsPaused": null,
    "nativeParameterNotUnique": null,
    "valueTypeMismatch": null,
    "numberOutOfRange": null,
    "selectNativeOption": null,
    "cannotPrepare": null,
    "noChanges": null,
    "prepareBasisMismatch": null,
    "viewPreparedSourceFirst": null,
    "saveReceiptPlanMismatch": null,
    "operationPending": null,
    "syntaxInvalid": null,
    "styleEntryNotUnique": null,
    "parameterUndeclaredOrRepeated": null,
    "parameterComputedOrAdvanced": null,
    "nameCustomized": null,
    "nativeElementUnconfirmed": null,
    "ruleScopeUnconfirmed": null,
    "languageChinese": null,
    "languageJapanese": null,
    "regionUnspecified": null,
    "regionChinaMainland": null,
    "regionHongKong": null,
    "regionTaiwan": null,
    "regionUnitedStates": null,
    "regionUnitedKingdom": null,
    "regionJapan": null,
    "regionKorea": null,
    "regionFrance": null,
    "regionGermany": null,
    "retainNativeValue": {
      "p0": "text"
    },
    "title": null,
    "nativeStyleDescription": null,
    "automaticallyApplyStyle": null,
    "advancedNativeSource": null,
    "sourceEditingDescription": null,
    "moduleSource": null,
    "openStyleFileSource": null,
    "restoreReadSettings": null,
    "viewChanges": null,
    "applyLibraryStyle": null,
    "committedRereadSuffix": null,
    "unconfirmedRetrySameSuffix": null,
    "draftUnapplied": null,
    "confirmSamePreparation": null,
    "rereadCommittedSettings": null,
    "confirmSameSave": null,
    "noLosslessSimplifiedControls": null,
    "readStyleRestoredDiskUnchanged": null,
    "nativeChangesToSave": null,
    "beforeOperation": null,
    "afterOperation": null,
    "preparedCheckApply": null,
    "styleSavedRecompiling": null,
    "styleSavedRefreshFailed": {
      "p0": "text"
    },
    "stillProcessingDraftRetained": null
  },
  "workspaceTools": {
    "toolbar": null,
    "createdNoteOpenResultMissing": null,
    "importReceiptLibraryLocationMissing": null,
    "compileBeforeProofreading": null,
    "openLibraryFirst": null,
    "libraryChangedRereadSuggestions": null,
    "linksAnnotations": null,
    "queriesViews": null,
    "sync": null,
    "processingDefaultsVocabulary": null,
    "sharedDefaultsCommitted": null,
    "noteResources": null,
    "previousResourceImportConfirmed": null,
    "previousImportIncomplete": null,
    "resourceSizeLimit": null,
    "noteChangedSelectResourceAgain": null,
    "importResource": null,
    "resourceCopyDescription": {
      "p0": "text",
      "p1": "text"
    },
    "currentResourceManifest": null,
    "import": null,
    "resourceImportUnconfirmed": null,
    "draftChangedPrepareAgain": null,
    "linkSourceChangesIncomplete": null,
    "linkProposalPreviewMismatch": null,
    "linkUpdatedInDraft": null,
    "committedUiUpdateIncomplete": null,
    "openLibraryBeforeStyle": null,
    "importCommittedStatusMismatch": null,
    "resourceImportDeliveryPending": null,
    "originalImportEnded": null,
    "originalImportPending": null,
    "originalImportResultPending": null
  },
  "remoteSync": {
    "title": null,
    "description": null,
    "serviceAddress": null,
    "fullSyncCredential": null,
    "transferProgress": null,
    "progressCounts": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "text"
    },
    "finishPreparationOrTransfer": null,
    "readDirectorySelectObject": null,
    "pairingChanged": null,
    "confirmingOriginalTransfer": null,
    "readRemoteCatalog": null,
    "readingRemoteCatalog": null,
    "remoteObject": {
      "p0": "text",
      "p1": "text"
    },
    "remoteObjectCount": {
      "p0": "integer"
    },
    "uploadSelectedLocal": null,
    "receiveSelectedRemote": null,
    "stopRemoteTransfer": null,
    "readingOriginalTransferStatus": null
  },
  "syncRevalidation": {
    "kindLibraryBookmark": null,
    "kindPropertyDefinitions": null,
    "keepOriginalVersion": {
      "p0": "text"
    },
    "useRepairedContent": {
      "p0": "text",
      "p1": "text"
    },
    "object": null,
    "decision": null,
    "localOriginalVersion": null,
    "reviewedVersion": null,
    "checkWithTransactionOrDependencies": null,
    "semanticDependencies": {
      "p0": "text",
      "p1": "text"
    },
    "noOtherObjects": null,
    "technicalVersionsRequest": null,
    "title": null,
    "description": null,
    "candidateDescription": null,
    "candidateHistoryMissingPieces": null,
    "readActualDependencies": null,
    "resolveUnconfirmedRepairInput": null,
    "reviewSelectionChanged": null,
    "confirmDependenciesPreview": null,
    "receivedBranchCount": {
      "p0": "integer"
    },
    "dependencyCandidateOnly": null,
    "keepCompleteVersion": {
      "p0": "text"
    },
    "technicalCommitDependencies": null,
    "selectedDecision": {
      "p0": "text"
    },
    "unselectedNoDecision": null,
    "keepBranchDescription": null,
    "readOriginalFile": {
      "p0": "text"
    },
    "resolveFileRepairInput": null,
    "fileReadBasisChanged": null,
    "repairContent": {
      "p0": "text"
    },
    "adoptFileRepair": null,
    "repairAdoptedRereadDependencies": null,
    "sameAsOriginalKeepRevision": null,
    "repairUnadopted": null,
    "discardUnadoptedInput": null,
    "actualReviewBasis": null,
    "checkReviewBeforePreview": null,
    "annotationTargetState": {
      "p0": "text",
      "p1": "text"
    },
    "targetVerified": null,
    "discussionRetainedTargetUnavailable": null
  },
  "error.api": {
    "workerIoFailure": null,
    "workerExecutableUnavailable": null,
    "workerStartFailed": null,
    "workerInputEncodingFailed": null,
    "workerPipeFailure": null,
    "workerOutputEncodingFailed": null,
    "workerRequestInvalid": null,
    "workerFrozenEncodingInvalid": null,
    "workerNotesInputBudget": null,
    "workerNotesFrozenFilesRequired": null,
    "workerNotesSizeOverflow": null,
    "workerNotesFrozenFilesBudget": null,
    "workerNotesSourceBudget": null,
    "workerNotesResultBudget": null,
    "workerRenderInputBudget": null,
    "workerRenderSizeOverflow": null,
    "workerRenderFrozenFilesBudget": null,
    "launchRootUnavailable": null,
    "launchPathUnavailable": null,
    "launchDocumentUnavailable": null,
    "workerOutputBudget": null,
    "workerDiagnosticBudget": null,
    "jsonDataInvalid": null,
    "jsonSyntaxInvalid": null,
    "jsonContentTypeRequired": null,
    "requestBodyBudget": null,
    "requestBodyUnavailable": null,
    "launchSessionUnavailable": null
  },
  "hostedCitations": {
    "inputCacheUnparseable": null,
    "catalogFormatUnconfirmed": null,
    "catalogReadIncomplete": null,
    "insertionDescription": null,
    "receiptCurrentBasisMissing": null,
    "basisChangedReread": null,
    "checkWritableDraftAndSave": null,
    "proposalEnteredDraft": {
      "p0": "text"
    },
    "proposalIncomplete": null,
    "authorizationChanged": null,
    "recoveryNotWritable": null,
    "inputNotDurable": null,
    "checkDraftAndOriginalSave": null,
    "nativeKeyInvalid": null,
    "originalWorkUnavailable": null,
    "citationBindingEnteredDraft": null,
    "proposalIncompleteOriginalRetained": null,
    "title": null,
    "readControlsAndRelations": null,
    "citationReadIncomplete": null,
    "navigationIncomplete": null,
    "catalogPartial": null,
    "workLabel": null,
    "selectAuthorizedWork": null,
    "originalWorkOutsideCatalog": null,
    "nativeCitationKey": null,
    "addProposalToDraft": null
  },
  "hostedContentImport": {
    "nativePackage": null,
    "inspectOriginal": null,
    "prepareFixedSlotImport": null,
    "recoveryUnparseable": null,
    "fixedSlot": null,
    "format": null,
    "original": null,
    "title": null,
    "description": null,
    "refreshSlots": null,
    "authorizationChanged": null,
    "recoveryNotWritable": null,
    "originalRequestNotDurable": null,
    "originalSizeLimit": null,
    "originalReadNotPrepared": null,
    "slotCatalogUnconfirmed": null,
    "selectSlotFormatOriginal": null,
    "originalCanCreate": null,
    "originalConflictsOrUnmappedReferences": null,
    "committedDraftRetained": null,
    "uploadPlanPrepared": null,
    "factsCheckedNotFalseSuccess": null,
    "checkOriginalUploadLosses": null,
    "memberScopeUnconfirmed": null,
    "selectAuthorizedEmptySlot": null,
    "targetUnavailableSuffix": null,
    "originalSlotUnavailable": null,
    "currentOriginalSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "readingSuffix": null,
    "selectOriginalHint": null,
    "discardCorruptRecovery": null,
    "exactOriginalInspection": null,
    "originalInspectionSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "canPrepareCreation": null,
    "cannotPrepare": null,
    "originalOperation": null,
    "originalUploadSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text",
      "p3": "integer"
    },
    "idRetainedAwaitingAuthorization": null,
    "laterInputRetainedOriginalPlanOnly": null,
    "planRecordCount": {
      "p0": "text"
    },
    "lossConsentAria": null,
    "lossConsentLabel": null,
    "commitOriginalPlan": null,
    "queryOriginalOperation": null,
    "retryCompleteOriginalRequest": null,
    "endUninstalledOriginal": null,
    "locatorNotReadPermission": null,
    "viewAuthorizedMembers": null,
    "endCompletedReceiptKeepOriginal": null,
    "authorizedMembers": null,
    "membersPartial": null,
    "membersScopeDescription": null,
    "openMember": {
      "p0": "text"
    }
  },
  "hostedMediaImport": {
    "prepareCollectionImport": null,
    "collection": null,
    "name": null,
    "original": null,
    "title": null,
    "description": null,
    "readAllowed": null,
    "readDenied": null,
    "downloadAllowed": null,
    "downloadDenied": null,
    "importAllowed": null,
    "importDenied": null,
    "recycledReadOnlySuffix": null,
    "originalCollectionUnavailable": {
      "p0": "text"
    },
    "recoveryNotWritable": null,
    "storageUnavailable": null,
    "originalSizeLimit": null,
    "inputChangedDuringRead": null,
    "originalReadRequestPersistenceRequired": null,
    "resultUnconfirmed": null,
    "readingKeepInput": null,
    "committedLocatorNotAuthority": null,
    "planPrepared": null,
    "originalEndedNotSaved": null,
    "originalNeedsVerification": null,
    "originalSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "readingSuffix": null,
    "selectOriginalHint": null,
    "recoveryUnparseable": null,
    "discardCorruptRecovery": null,
    "originalOperation": null,
    "originalOwnershipSummary": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "uploadPreviewUnavailable": null,
    "laterInputChangedBasis": null,
    "queryOriginalOperation": null,
    "retryOriginalPreparation": null,
    "commitOriginalPlan": null,
    "inputOrAuthorityChanged": null,
    "endUninstalledOriginal": null,
    "locatorRequiresIndependentAuthority": null,
    "clearCompletedReceiptKeepFile": null
  },
  "hostedRegistry": {
    "originalSelectionUnavailable": null,
    "recoveryUnparseable": null,
    "authorizationChanged": null,
    "recoveryNotWritable": null,
    "requestNotDurable": null,
    "catalogFormatUnconfirmed": null,
    "committedNavigationOnly": null,
    "checkProposalThenCommit": null,
    "factsCheckedNotFalseSuccess": null,
    "readAuthorizedCatalogFirst": null,
    "addressEligibilityUnconfirmed": null,
    "authorizedTag": null,
    "authorizedDirectory": null,
    "copyVerifiedAddress": null,
    "checkingSelectedTagIdentity": null,
    "title": null,
    "refreshCatalogs": null,
    "navigationScopeDescription": null,
    "directoryCatalogPartial": null,
    "checkDirectory": {
      "p0": "text"
    },
    "tagCatalogPartial": null,
    "tagReadUnavailable": null,
    "authorizedTagCatalog": null,
    "proposal": null,
    "operationKind": null,
    "admitDirectory": null,
    "createTag": null,
    "renameTag": null,
    "moveTag": null,
    "directorySlot": null,
    "selectSlot": null,
    "targetTag": null,
    "completeStructureNotReadable": null,
    "tagDisplayName": null,
    "sameNameTagCount": {
      "p0": "integer"
    },
    "prepareProposal": null,
    "originalOperation": null,
    "idAwaitingAuthorization": null,
    "originalTag": null,
    "proposedName": null,
    "originalParent": null,
    "proposedParent": null,
    "commitOriginalProposal": null,
    "checkOriginalOperation": null,
    "endUninstalledOriginal": null,
    "checkCurrentOriginalAddress": null,
    "prepareAnotherOperation": null
  },
  "hostedBackup": {
    "recoveryUnparseable": null,
    "authorizationChanged": null,
    "recoveryNotWritable": null,
    "requestNotDurable": null,
    "eligibilityUnconfirmed": null,
    "generatedOriginalArtifact": null,
    "committedArtifactUnavailable": null,
    "planPrepared": null,
    "factsCheckedNotFalseSuccess": null,
    "generationNotPermitted": null,
    "checkOriginalPlan": null,
    "closeReceiptUnconfirmed": null,
    "artifactNotAuthorizedForDownload": null,
    "downloadLengthIncomplete": null,
    "downloadDigestMismatch": null,
    "verifiedDelivery": {
      "p0": "text"
    },
    "title": null,
    "description": null,
    "discardCorruptRecovery": null,
    "prepareBackup": null,
    "refreshEligibility": null,
    "originalRequest": null,
    "idAwaitingAuthorization": null,
    "committedArtifactUnavailableNoReplacement": null,
    "consentAria": null,
    "consentLabel": null,
    "generateOriginalPlan": null,
    "queryOriginalRequest": null,
    "retryOriginalPreparation": null,
    "endUninstalledPlan": null,
    "downloadOriginalBackup": null,
    "closeArtifact": null,
    "endCompletedReceipt": null
  },
  "diagramRender": {
    "widthOutOfRange": null,
    "pngContentUnsupported": null,
    "externalResourcesDisallowed": null,
    "styleNeedsExternalResources": null,
    "dimensionsMissing": null,
    "imageTooTall": null,
    "pngUnavailable": null,
    "pngFailed": null
  },
  "diagramState": {
    "sourceLengthInvalid": null,
    "sourceControlCharacters": null,
    "offlineSourceUnsupported": null,
    "exactPngSizeUnsupported": null,
    "pngSizeMismatch": null,
    "identityInvalid": null,
    "sourceBasisChanged": null,
    "draftSizeLimit": null,
    "imageSourceMismatch": null
  },
  "diagramPanel": {
    "noteNotEditable": null,
    "openEditableNoteFirst": null,
    "closeKeepInput": null,
    "mermaidSource": null,
    "pngWidth": null,
    "diagramLocation": null,
    "newDiagramAtEnd": null,
    "diagramChoice": {
      "p0": "integer",
      "p1": "text",
      "p2": "text"
    },
    "sourceChangedSuffix": null,
    "generatePngPreview": null,
    "generatingOffline": null,
    "pngGeneratedSummary": {
      "p0": "integer",
      "p1": "integer"
    },
    "confirmImageWriteDraft": null,
    "noteOrPermissionChanged": null,
    "diagramWrittenToDraft": null,
    "pngPreviewAlt": null,
    "sourceOrSizeChanged": null,
    "sourceAndPngDescription": null,
    "pngWidthRange": null
  },
  "latexInsertion": {
    "openEditableNoteFirst": null,
    "selectionCharacterBoundaryInvalid": null,
    "noteOrSelectionBasisChanged": null,
    "draftChangedDuringPreview": null,
    "nativeFormulaCompileFailed": null,
    "completeDocumentPreview": null,
    "layoutRequiresPagination": null,
    "noteOrEligibilityChanged": null,
    "formulaEnteredDraft": null,
    "insertConfirmationHint": null,
    "replaceConfirmationHint": null
  },
  "mathLatex": {
    "supportFractionsRoots": null,
    "supportOperators": null,
    "supportDelimiters": null,
    "supportEnvironments": null,
    "supportText": null,
    "unsupportedExecution": null,
    "depthLimit": {
      "p0": "integer"
    },
    "commandAfterBackslashMissing": null,
    "duplicateScript": {
      "p0": "text"
    },
    "superscriptPrefix": null,
    "subscriptPrefix": null,
    "groupClosingBraceMissing": null,
    "argumentMissing": null,
    "textBracesRequired": {
      "p0": "text"
    },
    "textDepthLimit": {
      "p0": "integer"
    },
    "textCommandNotExecuted": {
      "p0": "text",
      "p1": "text"
    },
    "textCharacterEscapeRequired": {
      "p0": "text",
      "p1": "text"
    },
    "textClosingBraceMissing": {
      "p0": "text"
    },
    "delimiterUnsupported": null,
    "rightDelimiterMissing": null,
    "environmentUnsupported": {
      "p0": "text"
    },
    "cellLimit": {
      "p0": "integer"
    },
    "customRowSpacingUnsupported": null,
    "environmentEndMissing": {
      "p0": "text",
      "p1": "text"
    },
    "environmentEndMismatch": {
      "p0": "text",
      "p1": "text"
    },
    "casesColumnLimit": null,
    "matrixColumnsMismatch": null,
    "atomLimit": {
      "p0": "integer"
    },
    "unsafeCommandNotExecuted": {
      "p0": "text"
    },
    "rootIndexIncomplete": null,
    "unexpectedCommand": {
      "p0": "text"
    },
    "commandUnknown": {
      "p0": "text"
    },
    "unexpectedCharacter": {
      "p0": "text"
    },
    "characterNeedsTextOrEscape": {
      "p0": "text"
    },
    "chineseTextSemantics": null,
    "characterMathMeaningUnsupported": {
      "p0": "text"
    },
    "inputLimit": {
      "p0": "integer"
    },
    "controlCharactersUnsupported": null,
    "unicodeIncomplete": null,
    "outerDelimiterUnclosed": null,
    "formulaInputRequired": null,
    "dialogLabel": null,
    "originalInputLabel": null,
    "insertionMode": null,
    "inlineFormula": null,
    "displayFormula": null,
    "convertPreview": null,
    "confirmInsert": null,
    "cancelInsertion": null,
    "nativeEditingDescription": null,
    "conversionSupport": null,
    "inputChangedConvertAgain": null,
    "diagnosticCharacterRange": {
      "p0": "text",
      "p1": "integer",
      "p2": "integer"
    },
    "generatingPreview": null,
    "sourcePreviewGenerated": null,
    "previewGenerated": null,
    "previewFailedInputRetained": {
      "p0": "text"
    },
    "insertedOriginalRetained": null,
    "insertionFailedInputRetained": {
      "p0": "text"
    },
    "cancelledDraftUnchanged": null,
    "insertionBusy": null
  },
  "mathSelection": {
    "notCurrentNativeMathTree": null,
    "formulaNoLongerInProjection": null,
    "uniqueCurrentSourceRangeMissing": null,
    "subexpressionSourceUnproven": null,
    "rangeLabel": null,
    "chooseRangeKind": null,
    "wholeFormula": null,
    "symbol": null,
    "subexpression": null,
    "candidateRange": {
      "p0": "text",
      "p1": "text",
      "p2": "integer",
      "p3": "integer"
    },
    "actualSourceRange": null,
    "noProvenRange": null,
    "useRange": null,
    "sourceChangedInputRetained": null
  },
  "nativeCitation": {
    "sourceBoundaryRequired": null,
    "multipleWorkKeys": null,
    "suggestedKeyInvalid": null,
    "suggestedKeyConflict": null,
    "formNormal": null,
    "formNarrative": null,
    "formAuthorOnly": null,
    "formYearOnly": null,
    "formFullEntry": null,
    "formBibliographyOnly": null,
    "catalogUnavailable": null,
    "catalogPartial": null,
    "authorizedScopeRead": null,
    "typeNoteLink": null,
    "typeFormalCitation": null,
    "typeCrossReference": null,
    "insertionType": null,
    "citationForm": null,
    "supplementPlaceholder": null,
    "customDisplayPlaceholder": null,
    "searchTargets": null,
    "selectTarget": null,
    "targetAria": null,
    "nativeKeyPlaceholder": null,
    "selectPublishedWork": null,
    "formAndStyleDescription": null,
    "authoredDisplayDescription": null,
    "insertFormalCitation": null,
    "insertNoteLink": null,
    "insertNativeCitation": null,
    "selectLocalTarget": null,
    "unlabelledTargetChoice": {
      "p0": "text",
      "p1": "text"
    },
    "crossReferenceTarget": null,
    "crossReferenceNumber": null,
    "crossReferencePage": null,
    "crossReferenceCustomText": null,
    "crossReferenceForm": null,
    "newLabelPlaceholder": null,
    "insertCrossReference": null,
    "labelAndReferenceDescription": null,
    "previewLabelRenameScope": null,
    "renameAuthorScopeLabel": null,
    "labelRenameDescription": null,
    "bindingsAndSourceCitations": null,
    "authorizedTargetUnavailable": null,
    "bindingWithoutProvenSource": null,
    "authoredSlotCount": {
      "p0": "integer"
    },
    "htmlMemberCounts": {
      "p0": "integer",
      "p1": "integer"
    },
    "locateDisplayMainSource": {
      "p0": "integer"
    },
    "dynamicOwnershipUnproven": null,
    "renameKeyTo": {
      "p0": "text"
    },
    "previewCompleteKeyRename": null,
    "renameOwnedKey": null,
    "locateSourceKey": {
      "p0": "text"
    },
    "sourceFormStyle": {
      "p0": "text",
      "p1": "text",
      "p2": "text"
    },
    "explicitNativeExpression": null,
    "inheritedSetRule": null,
    "inheritedStyleBibliography": null,
    "bibliographyOnlySuffix": null,
    "nativeExpressionNoSafeControl": null,
    "keepCurrentOrInherited": null,
    "slotCitationForm": {
      "p0": "text"
    },
    "slotSupplement": {
      "p0": "text"
    },
    "updateChangedParametersOnly": null,
    "updateOneCitation": null,
    "citationStylePlaceholder": null,
    "updateOnlyCitationStyle": null,
    "updateOneNativeStyle": null,
    "incomingBySourceNote": null,
    "authoredIncomingUnproven": null,
    "noneFoundScopeIncomplete": null,
    "sourceCitationCount": {
      "p0": "text",
      "p1": "integer"
    },
    "noteLinkDisplayText": null,
    "authorizedCurrentTitle": {
      "p0": "text"
    },
    "locateNativeLink": null,
    "currentTitleOriginalBody": {
      "p0": "text"
    },
    "targetUnavailableOldTitleHidden": null,
    "updateSelectedLinkText": null,
    "sourceCandidateTypeUnconfirmed": null,
    "unappliedOldSourceInput": null,
    "oldInputRetained": null
  },
  "officeImportOptions": {
    "configuredExternalSoftware": null,
    "captionInspectionExpired": null,
    "captionPairingRequired": null,
    "captionObjectPairOnce": null
  },
  "error.core.posix": {
    "fileScopeUnavailable": null,
    "incompatibleFileScope": null,
    "nonUtf8Name": null,
    "nulName": null,
    "basenameRequired": null,
    "nativeFilesystemRequired": null,
    "opaqueHandleSizeUnsupported": null,
    "serviceCredentialsRequired": null,
    "absoluteEnrollmentRequired": null,
    "traversalForbidden": null,
    "administratorEnrollmentRequired": null,
    "distinctOsIdentitiesRequired": null,
    "foreignMachine": null,
    "deviceKeyProtectionRequired": null,
    "deviceKeyOutsideProfileRequired": null,
    "nonLoginServiceRequired": null,
    "physicalRootMismatch": null,
    "authorityChanged": null,
    "outsideControlledRoot": null,
    "privateOrdinaryEntryRequired": null,
    "filesystemChanged": null,
    "namespaceReadsUnavailable": null,
    "namespaceReadConflict": null,
    "readParentUnavailable": null,
    "depthBudget": null,
    "admissionBudget": null,
    "symbolicOrSpecialEntry": null,
    "descriptorAuthorityRequired": null,
    "originalEntryChangedBeforeOpen": null,
    "negativeModifiedTime": null,
    "modifiedTimeRange": null,
    "currentCoordinateUnavailable": null,
    "truncatedDirectoryEntry": null,
    "invalidDirectoryEntry": null,
    "unterminatedDirectoryEntry": null,
    "leafRequired": null,
    "crossRootMove": null,
    "entryParentUnavailable": null,
    "rootMoveForbidden": null,
    "entryBindingUnavailable": null,
    "originalEntryChanged": null,
    "parentRequired": null,
    "participantBudget": null,
    "independentRootsRequired": null,
    "participantMissing": null,
    "canonicalWitnessChanged": null,
    "directoryWitnessChanged": null,
    "movingRootMissing": null,
    "sourceParentMissing": null,
    "directoryNotRetained": null,
    "targetParentMissing": null,
    "directoryAlreadyRetained": null,
    "freshRootBirthRequired": null,
    "extendedKeyAclForbidden": null,
    "exactUtf8BasenameRequired": null,
    "workerAccountRequired": null,
    "exclusiveServiceGroupRequired": null,
    "rootPathRequired": null,
    "rootPermissionsRequired": null,
    "enrollmentChanged": null,
    "pathOutsideRoot": null,
    "privilegeBoundaryRequired": null,
    "namespaceTraversal": null,
    "sourceBasenameRequired": null,
    "movingBasenameRequired": null,
    "relativeTraversal": null,
    "movingParentRequired": null,
    "directoryParentRequired": null,
    "privateTraversal": null,
    "outputParentRequired": null,
    "pathTraversal": null,
    "createdParentRequired": null,
    "enrollmentUuidRequired": null,
    "outputBasenameRequired": null,
    "ordinaryEntryRequired": null
  },
  "loss.core.nativeImport": {
    "generatedBibliographyRetained": null,
    "resourceModuleContextRetained": null,
    "settingsRetained": null
  },
  "loss.core.nativeExport": {
    "unregisteredFileOmitted": null
  },
  "error.core.sync.cloneLayout": {
    "trashPlacementRequired": null,
    "placementGraphIncomplete": null,
    "originalCreateTreeRequired": null,
    "namespaceOverlap": null
  },
  "error.core.sync.memberRetirement": {
    "exactFileRevisionsRequired": null,
    "placementParentInvalid": null,
    "historicalBlobMissing": null,
    "fileNamesAliased": null
  },
  "error.core.sync.replica": {
    "setupNodeDuplicate": null,
    "directoryMarkerIdentityMissing": null,
    "directoryMarkerNotAdmitted": null,
    "capturedFileMissing": null,
    "originalCutPhysicalEvidenceMissing": null,
    "capturedFileChangedDuringBinding": null,
    "capturedNodeCanonicalSourceMissing": null,
    "capturedSourceIdentityChanged": null,
    "initialParentCheckpointMissing": null,
    "publicationCommitOrderMissing": null,
    "eventCommitOrderMissing": null,
    "publicationObjectLocatorMissing": null,
    "operationCrossesBindings": null,
    "compoundOriginalApplicationRequired": null,
    "relocatedObjectBasisMissing": null,
    "relocatedCanonicalFileBasisMissing": null,
    "relocatedCanonicalRevisionMissing": null,
    "nodeCreationIdentityMissing": null,
    "objectFileOutsideOwner": null,
    "directoryIdentityMissing": null,
    "directoryIdentityAlreadyPresent": null,
    "nodeIdentityAlreadyPresent": null,
    "originalBlobMissing": null
  },
  "error.core.sync.revalidation": {
    "proposalSelectionInvalid": null,
    "unrelatedBlobs": null,
    "stateEvidenceInvalid": null,
    "queryRowNodeOwnerRequired": null,
    "adoptionInstalledOwnerRequired": null,
    "adoptionObservedAfterMissing": null
  },
  "error.core.sync.revalidationWriter": {
    "receivedCutSelectionInvalid": null,
    "installationReplicaMismatch": null,
    "reviewReplicaMismatch": null,
    "decisionOriginalApplicationRequired": null,
    "proposalAfterStatesMismatch": null,
    "adoptionOriginalApplicationRequired": null,
    "adoptionNoWriteTransactionRequired": null,
    "adoptionOriginalRequestRequired": null,
    "adoptionOriginalUpdateRequired": null,
    "externalAdoptionCannotRewrite": null,
    "adoptionOriginalPublicationRequired": null,
    "adoptionPublicationMismatch": null,
    "adoptionCannotCreateOwner": null,
    "adoptionOriginalCutChanged": null,
    "evidenceOriginalApplicationRequired": null,
    "historicalBlobDigestChanged": null,
    "evidenceOriginalRootMismatch": null,
    "absentConfigurationUnsupported": null,
    "annotationPreservedAwaitingReconnection": {
      "annotationId": "text"
    },
    "annotationTargetQualificationUnavailable": null
  },
  "error.core.sync.store": {
    "storedRecordDigestMismatch": null,
    "storedManifestNotCanonical": null,
    "recordDigestMismatch": null,
    "manifestRecordBudget": null,
    "manifestNotCanonical": null,
    "blobRecordBudget": null,
    "transferRecordBudget": null,
    "receivedRevisionAmbiguous": null,
    "replicaFamilyMismatch": null,
    "recordInventoryIncomplete": null,
    "recordNameNotUtf8": null,
    "recordUnexpected": null,
    "recordByteBudget": null,
    "immutableRecordDiffers": null
  },
  "error.core.sync.transport": {
    "pairedFamilyMismatch": null,
    "unrelatedEntries": null
  },
  "loss.core.hostedFeature": {
    "wordLayout": null,
    "wordListNumbering": null,
    "wordFormatRevision": null,
    "wordCommentTarget": null,
    "wordNestedRevision": null,
    "wordLink": null,
    "wordImageFormat": null,
    "wordImageLayout": null,
    "wordImageMissing": null,
    "wordField": null,
    "wordStructure": null,
    "wordTableLayout": null,
    "docxImport": null,
    "generatedBibliography": null,
    "resourceModuleContext": null,
    "settings": null,
    "unregisteredFiles": null,
    "contentImport": null,
    "structureCopy": null
  },
  "error.data.taskReminder": {
    "memberTextRequired": {
      "member": "text"
    },
    "directRecordRequired": null,
    "membersNotClosed": null,
    "requiredMemberMissing": null,
    "intentByteBudget": null,
    "identityInvalid": null,
    "instantDueRequired": null,
    "advanceOutOfRange": null,
    "advanceOverflow": null,
    "dueDayInputRequired": null,
    "civilDueUnavailable": null,
    "civilDueInvalid": null,
    "calendarProviderUnavailable": null,
    "clockMissing": null,
    "nativeTimeRequired": null,
    "clockInvalid": null,
    "clockNotCanonical": null,
    "clockLeapSecondUnsupported": null,
    "fractionOutOfRange": null,
    "zoneProviderUnavailable": null,
    "foldInvalid": null,
    "civilTimeInGap": null,
    "civilTimeAmbiguous": null,
    "kindUnknown": null,
    "minuteOverflow": null,
    "minuteCoverageUnavailable": null,
    "civilDayOutOfBounds": null,
    "completeCivilDueRequired": null,
    "selectorCardinality": null,
    "validationUnavailable": null,
    "resolutionInvalid": null
  },
  "error.reminder": {
    "clockBeforeEpoch": null,
    "clockOverflow": null,
    "originalNotificationInvalid": null,
    "deliveryDescriptionBudget": null,
    "stateInvalid": null,
    "librarySelectionInvalid": null,
    "subscriptionInvalid": null,
    "originalEffectInvalid": null,
    "activationDuplicate": null,
    "originalSummaryMissing": null,
    "summaryRequiresPreCallFailure": null,
    "recordBudget": null,
    "summaryMembersInvalid": null,
    "summaryEffectMismatch": null,
    "summaryActivationDuplicate": null,
    "settingsMutationInvalid": null,
    "stateByteBudget": null,
    "librariesMissing": null,
    "libraryIdentityMissing": null,
    "libraryIdentityFieldsInvalid": null,
    "foreignDevice": null,
    "deviceMismatch": null,
    "revisionOverflow": null,
    "recordCursorInvalid": null,
    "originalRecordMissing": null,
    "originalLibraryMissing": null,
    "originalLibraryRootChanged": null,
    "openTargetIdentityChanged": null,
    "openLibraryChanged": null,
    "reminderIdMissing": null,
    "definitionMissing": null,
    "triggerMissing": null,
    "selectionChanged": null,
    "liveTaskUnavailable": null,
    "taskLocationUnavailable": null,
    "taskLocationChanged": null,
    "taskReferenceInvalid": null,
    "taskLibraryMismatch": null,
    "qualifiedTaskSourceMissing": null,
    "savedObjectNotTask": null,
    "savedTaskStatusInvalid": null,
    "savedTaskStatusUnavailable": null,
    "sessionUnavailable": null,
    "dependencyConflict": null,
    "inputGuardCountBudget": null,
    "dependencyOutsideLibrary": null,
    "inputParentChanged": null,
    "inputByteOverflow": null,
    "inputGuardByteBudget": null,
    "inputChangedBeforeDecision": null,
    "inputChangedDuringDecision": null,
    "selectedRootMismatch": null,
    "libraryChangedDuringSelection": null,
    "librarySelectionMissing": null,
    "subscriptionIdentityInvalid": null,
    "subscriptionMissing": null,
    "saveBeforeEnable": null,
    "selectLibraryFirst": null,
    "selectedLibraryDisabledOrChanged": null,
    "notDue": null,
    "requiresMissedSummary": null,
    "attemptCounterOverflow": null,
    "summaryMemberCountInvalid": null,
    "summaryMemberNotMissed": null,
    "summaryMemberDuplicate": null,
    "summaryMemberHandled": null,
    "summaryMemberEffectPossible": null,
    "summaryAttemptCounterOverflow": null,
    "permitAlreadyAdmitted": null,
    "permitChanged": null,
    "notificationMemberHandled": null,
    "originalSelectionMissing": null,
    "minuteEndedBeforeCall": null,
    "definitionChanged": null,
    "externalPermitAlreadyAdmitted": null,
    "deliveryResultMismatch": null,
    "unknownCannotBecomePreCallFailure": null,
    "notificationCursorInvalid": null,
    "originalMemberMissing": null,
    "originalMemberLibraryMissing": null,
    "osHistoryMismatch": null,
    "originalEffectMissing": null,
    "originalSummaryMemberMissing": null,
    "activationInvalid": null,
    "activationUnavailable": null,
    "defaultConfigurationOccupied": null,
    "minuteBoundaryMissing": null,
    "mutationIdInvalid": null,
    "mutationInputConflict": null,
    "settingsChanged": null,
    "settingsRevisionOverflow": null,
    "taskNotEligible": null,
    "readyDefinitionMissing": null,
    "candidateChanged": null,
    "libraryNotSelected": null,
    "notEnabled": null,
    "permitExpired": null,
    "osNotificationMissing": null,
    "temporalValueInvalid": null,
    "savedFieldUnavailable": {
      "field": "text"
    },
    "libraryIdentityChanged": null,
    "savedTriggerUnavailable": null,
    "scheduleTargetChanged": null,
    "stateVersionUnsupported": null,
    "summaryCooldownInvalid": null,
    "summaryClockRollback": null,
    "summaryOverflowInvalid": null,
    "summaryPrepareCapacity": null
  },
  "status.reminder": {
    "externalSubmissionUnknown": null
  },
  "error.device": {
    "reminderRecordInvalid": null,
    "recordInterrupted": {
      "point": "text"
    }
  },
  "error.localService": {
    "bindFailed": {
      "port": "text"
    },
    "documentEncodingFailed": null
  },
  "error.core.originalScope.draft": {
    "retainedScopeDiffers": null,
    "inputScopeDiffers": null,
    "participantDiffers": null
  },
  "error.core.originalScope.actor": {
    "unsupportedOriginalScope": null,
    "noInputReferencesPlan": null,
    "qualifiedLibraryRequired": null,
    "proposalOwnerDiffers": null,
    "fileSaveScopeDiffers": null,
    "transactionOwnerDiffers": null,
    "noInputRequiresEmptyCancelledFence": null,
    "noInputMetadataBudget": null,
    "fenceScopeChanged": null,
    "fenceOutsideNamespace": null,
    "fenceNamespaceInvalid": null,
    "fenceNamespaceDiffers": null,
    "fenceLeafInvalid": null,
    "originalOwnerUnqualified": null,
    "noInputBackupOwnerAbsent": null,
    "unboundBackupOwnerDiffers": null,
    "planInputOwnerDiffers": null
  },
  "error.core.originalScope.creation": {
    "physicalResultUnavailable": null,
    "originalNotRetained": null,
    "originalNotCommittedCreation": null
  },
  "error.core.originalScope.save": {
    "originalNotFileSave": null,
    "requestParticipantsDiffer": null,
    "frozenFingerprintDiffers": null,
    "syncOwnerDiffers": null,
    "planParticipantsOrReceiptInvalid": null,
    "saveAsBirthUnavailable": null,
    "physicalIdentityMissing": null,
    "originalLibraryUnavailable": null,
    "physicalOwnerLibraryDiffers": null,
    "admittedLocationNotUnique": null,
    "physicalObjectDiffers": null,
    "deliveryOwnerOrScopeChanged": null
  },
  "error.core.originalScope.operation": {
    "transactionIdentityOrKindDiffers": null,
    "planResultContractUnsupported": null
  },
  "error.core.originalScope.backup": {
    "libraryIdentityDiffers": null,
    "unqualifiedScopeDiffers": null,
    "logicalPhysicalIdentityConflict": null
  },
  "error.core.fileSaveScope": {
    "qualifiedMetadataBudgetExceeded": null,
    "originalLibraryRootNotAbsolute": null,
    "retainedInputScopeUnsupported": null,
    "retainedFileSaveScopeUnsupported": null,
    "originalLocatorContradictsAdmission": null,
    "fileParentMissing": null,
    "ancestorOwnerUnproven": null,
    "physicalOwnerChanged": null,
    "targetContradictsScope": null
  },
  "error.core.originalDelivery": {
    "originalOpenFileUnavailable": null,
    "saveRetryDiffers": null,
    "physicalResultUnavailable": null,
    "producerMemberMismatch": null
  },
  "fileSave": {
    "invalidOriginalReceipt": null
  },
  "error.export.docx.math": {
    "spacingWidthApproximate": {
      "width": "text"
    },
    "spacingWidthUnspecified": null,
    "argumentMissing": {
      "element": "text"
    },
    "fractionLineWidthUnsupported": null,
    "accentLimitUnsupported": null,
    "accentLowerUpperUnsupported": null,
    "multipleSeparatorsUnsupported": null,
    "matrixRowUnsupported": null,
    "matrixCellUnsupported": null,
    "structureUnsupported": {
      "element": "text"
    },
    "variantUnsupported": {
      "variant": "text"
    }
  },
  "error.core.deviceState": {
    "clientPreferencesDisappearedDuringDeviceQualification": null
  },
  "error.core.hostedDestination": {
    "originalUniqueChildCapabilityIsUnavailable": null,
    "originalUniqueChildEvidenceExceedsItsByteBudget": null,
    "uniqueChildMemberMetadataExceedsItsBudget": null,
    "uniqueChildMemberBudgetIsExhausted": null,
    "retainedUniqueChildMembersExceedTheConfiguredBudget": null
  },
  "error.core.hostedLibraryTests": {
    "exactOriginalResourceDiffers": null
  },
  "error.core.lib": {
    "anotherProposalArrivedAfterThisRecoveryViewReopenAndCompareThe": null,
    "theOriginalLibraryActivationDoesNotIdentifyItsRetainedDecision": null
  },
  "error.core.fieldWire": {
    "incompleteFieldContainsDuplicateOrInvalidNativeMembers": null,
    "incompleteFieldContainsUnknownOrMissingNativeMembers": null,
    "nativeScalarInputMustBeAString": null,
    "incompleteJSONEscape": null,
    "invalidUTF16Escape": null,
    "invalidJSONStringEscape": null,
    "incompleteFieldIsNotAClosedNativeValue": null,
    "nativeFieldKindIsMissing": null,
    "nativeFieldKindMustBeAnIdentifier": null,
    "nativeBooleanIsInvalid": null,
    "incompleteNativeScalarHasNoExactOriginalControlAddress": null,
    "nativeListIsInvalid": null,
    "nativeRecordIsInvalid": null,
    "nativeMemberIdentifiersMustBeCompleteRetainUnfinishedKeyInputSeparately": null,
    "nativeRecordKeysAreDuplicated": null,
    "incompleteFieldHasAnUnknownNativeKind": null,
    "incompleteFieldWireIsInvalidJSON": null,
    "aCompleteNativeFieldMustUseValidState": null
  },
  "error.core.adopt": {
    "originalWorkspaceControlIsUnavailable": null
  },
  "error.core.apply": {
    "theOriginalRetiredSourceIsUnavailable": null,
    "incomingFileEscapedRoot": null
  },
  "error.core.replica": {
    "capturedReplicaFileDisappeared": null,
    "publicationLacksItsDurableCommitOrder": null,
    "replicaEventLacksCommitOrder": null
  },
  "error.core.store": {
    "existingImmutableRecordDiffers": null
  },
  "error.api.captureApi": {
    "theRetainedDeviceIdentityIsNotQualifiedForThisCoreProfile": null,
    "onlyAnAuthorRecoveryCheckpointIsDurableQueryTheOriginalOperation": null,
    "noDurableOriginalCaptureRequest": null,
    "thisRouteOnlyDispatchesTheOriginalLocalCaptureRequest": null,
    "originalTargetMovedAfterFreezingRetainAndSettleThisOriginalAttempt": null
  },
  "error.api.dataApi": {
    "schemaSerializationFailed": null,
    "theOriginalCaptureSchemaIdentityOrShapeChangedRawInputIs": null,
    "typedCaptureRequiresItsOriginalSchemaIdentityAndSemanticDigest": null
  },
  "error.api.desktopApi": {
    "theActualDesktopStatusIsUnavailable": null,
    "theExactOriginalSessionIDIsRequired": null
  },
  "error.api.knowledgeApi": {
    "templateSettingsCouldNotBeEncoded": null
  },
  "error.api.lib": {
    "sessionLocationsAreUnavailable": null,
    "sessionRenderProjectionsAreUnavailable": null,
    "sessionEditorProjectionsAreUnavailable": null
  },
  "error.api.mod": {
    "ownerHeaderExceedsItsFixedBudget": null,
    "ownerHeaderLengthIsInvalid": null,
    "ownerBodyLengthCannotBeRepresented": null,
    "ownerBodyExceedsItsFixedBudget": null,
    "theOriginalNotificationDeviceIsNotCurrent": null,
    "theOriginalNotificationAddressDiffers": null,
    "theOriginalStartupDeviceIsNotCurrent": null,
    "theExactPreparedCaptureRecordDiffers": null
  },
  "error.api.windows": {
    "theOwnerResultDoesNotMatchTheOriginalRequest": null,
    "theVerifiedOwnerHandshakeDoesNotMatchThisPhysicalProfileAnd": null,
    "localListenerHasNoPort": null,
    "localOwnerCredentialIsUnavailable": null,
    "ownerRoleAndLocalServiceAuthorityDiffer": null,
    "hostResultExceedsTheFixedOutputBudget": null,
    "hostedOwnerHasNoLocalBusinessBridge": null,
    "localAuthorityIsUnavailable": null,
    "unknownLocalOperation": null,
    "originalReplyExceedsTheFixedOutputBudget": null,
    "hostedOwnerAcceptsOnlyItsExactLifecycleControl": null,
    "hostControlDoesNotAcceptBusinessOrSecretBytes": null,
    "secretSidebandIsForbiddenForThisOperation": null,
    "transientSyncCredentialIsMissing": null,
    "syncPureInputIsInvalid": null,
    "syncConnectionPureInputIsMissing": null,
    "syncPureInputCannotContainCredentials": null,
    "credentialIsNotASCII": null
  },
  "error.api.structure": {
    "theOriginalCreationOperationIDMustBeACanonicalUUID": null,
    "authorizedStructureSourcesExceedThe5000MemberBudget": null
  },
  "error.api.scheduler": {
    "theDesktopStoppedAcceptingNotificationSubmissions": null
  },
  "error.api.capture": {
    "captureRequestKindDiffers": null,
    "theOriginalCaptureRequestContainsUnfinishedAuthorInputOriginalTextAnd": null
  },
  "error.api.members": {
    "authorizedStructureMembersExceedThe5000MemberBudget": null
  },
  "error.capture": {
    "versionUnsupported": {
      "actual": "text",
      "expected": "text"
    },
    "fieldIdentityRequired": {
      "field": "text"
    }
  },
  "error.sync": {
    "nativeCompileUnqualified": null
  },
  "error.notification": {
    "preparationFailed": null,
    "submissionUnknown": null
  },
  "error.api.worker": {
    "deadline": null,
    "inputBudget": null,
    "nonzeroExit": null,
    "outputRejected": null,
    "supervisionLost": null,
    "setupFailed": null,
    "inputEncoding": null,
    "cancelled": null,
    "transportFailed": null,
    "streamBudget": null,
    "processExitUnknown": null
  },
  "error.api.broker": {
    "originalResultUnknown": null
  },
  "workspaceRibbon": {
    "label": null,
    "file": null,
    "home": null,
    "insert": null,
    "knowledge": null,
    "review": null,
    "view": null,
    "collapse": null,
    "expand": null
  },
  "localChrome": {
    "files": null,
    "document": null,
    "preferences": null,
    "panes": null,
    "blocks": null,
    "note": null,
    "exchange": null,
    "library": null,
    "objects": null,
    "review": null,
    "navigation": null,
    "history": null,
    "text": null,
    "content": null,
    "annotations": null
  },
  "hostedChrome": {
    "editing": null,
    "format": null,
    "content": null,
    "inspector": null,
    "navigation": null,
    "files": null,
    "library": null,
    "settings": null,
    "note": null,
    "knowledge": null,
    "review": null,
    "preview": null
  }
};
