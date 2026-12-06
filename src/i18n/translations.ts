import type {
  DataBasis,
  EmissionSourceId,
  EmissionUnit,
  SampleFactory,
  SourceBasisSummary,
  ValidationFieldError,
} from '../engine/types.ts';

export type Language = 'en' | 'hi';

export type ServerErrorKey =
  // Stage 1 validation & general HTTP
  | 'INVALID_PAYLOAD'
  | 'EMPTY_ENTRIES'
  | 'TOO_MANY_ENTRIES'
  | 'INVALID_ENTRY'
  | 'UNKNOWN_SOURCE'
  | 'UNKNOWN_UNIT'
  | 'UNIT_MISMATCH'
  | 'NON_NUMERIC_QUANTITY'
  | 'NEGATIVE_QUANTITY'
  | 'ABSURD_QUANTITY'
  | 'INVALID_BASIS'
  | 'INVALID_LABEL'
  | 'INVALID_JSON_BODY'
  | 'API_NOT_FOUND'
  | 'NETWORK_ERROR'
  // Stage 2 intake
  | 'INTAKE_INVALID_BODY'
  | 'INTAKE_INVALID_MODE'
  | 'INTAKE_INVALID_PREVIOUS_ENTRIES'
  | 'INTAKE_EMPTY_TEXT'
  | 'INTAKE_TEXT_TOO_LONG'
  | 'INTAKE_AUDIO_MISSING'
  | 'INTAKE_AUDIO_MIME_REQUIRED'
  | 'INTAKE_AUDIO_UNSUPPORTED_FORMAT'
  | 'INTAKE_AUDIO_INVALID_BASE64'
  | 'INTAKE_AUDIO_EMPTY'
  | 'INTAKE_AUDIO_TOO_LARGE'
  | 'INTAKE_AUDIO_INVALID_DURATION'
  | 'INTAKE_AUDIO_TOO_LONG'
  | 'INTAKE_QUOTA_EXCEEDED'
  | 'INTAKE_AI_UNAVAILABLE'
  | 'INTAKE_EXTRACTION_INVALID_JSON'
  | 'INTAKE_EXTRACTION_INVALID_SHAPE'
  | 'INTAKE_EXTRACTION_TOO_MANY'
  | 'INTAKE_EXTRACTION_INVALID_VALUES'
  | 'INTAKE_PAYLOAD_TOO_LARGE'
  | 'INTAKE_RATE_LIMITED'
  // Bill photo extraction
  | 'BILL_PHOTO_MISSING'
  | 'BILL_PHOTO_UNSUPPORTED_FORMAT'
  | 'BILL_PHOTO_INVALID_BASE64'
  | 'BILL_PHOTO_TOO_LARGE'
  | 'BILL_PHOTO_UNREADABLE'
  // Stage 4 planner & explainer
  | 'PLANNER_INVALID_BODY'
  | 'PLANNER_SCENARIO_OBJECT'
  | 'PLANNER_UNKNOWN_MEASURE'
  | 'PLANNER_SOLAR_MODE'
  | 'PLANNER_SOLAR_KWH_INVALID'
  | 'PLANNER_SOLAR_KWH_MAX'
  | 'PLANNER_SOLAR_KWP_INVALID'
  | 'PLANNER_SOLAR_KWP_MAX'
  | 'PLANNER_SOLAR_YIELD_INVALID'
  | 'PLANNER_SOLAR_YIELD_MAX'
  | 'PLANNER_PRICE_INVALID'
  | 'PLANNER_PRICE_MAX'
  | 'PLANNER_FUEL_OLD_UNSUPPORTED'
  | 'PLANNER_FUEL_NEW_UNSUPPORTED'
  | 'PLANNER_FUEL_SAME'
  | 'PLANNER_FUEL_OLD_QTY_INVALID'
  | 'PLANNER_FUEL_OLD_QTY_MAX'
  | 'PLANNER_FUEL_NEW_QTY_INVALID'
  | 'PLANNER_FUEL_NEW_QTY_MAX'
  | 'PLANNER_PERCENT_SOURCE_UNSUPPORTED'
  | 'PLANNER_PERCENT_INVALID'
  | 'PLANNER_PERCENT_MAX'
  | 'PLANNER_SCENARIO_TYPE_UNSUPPORTED'
  | 'PLANNER_SCENARIOS_ARRAY'
  | 'PLANNER_SCENARIOS_MAX'
  | 'PLANNER_EXTRA_MEASURES_ARRAY'
  | 'PLANNER_EXTRA_MEASURES_MAX'
  | 'EXPLAIN_INVALID_BODY'
  | 'EXPLAIN_INVALID_KIND'
  | 'EXPLAIN_INVALID_LANGUAGE'
  | 'EXPLAIN_MEASURE_REQUIRED'
  | 'EXPLAIN_UNSUPPORTED_SOURCE'
  | 'EXPLAIN_INVALID_NUMBER';

export type PriceFieldKey =
  | 'electricityPrice'
  | 'oldFuelPrice'
  | 'newFuelPrice'
  | 'unitPrice';

export interface BilingualMessage {
  en: string;
  hi: string;
}

export interface TranslationBundle {
  appName: string;
  appTitle: string;
  primaryNavAria: string;
  navHome: string;
  navTalk: string;
  navResults: string;
  navPlanner: string;
  navMarketplace: string;
  langToggleLabel: string;
  heroPromisePrimary: string;
  heroPromiseSecondary: string;
  heroMicButtonLabel: string;
  heroMicButtonSub: string;
  heroManualJumpLabel: string;
  // Talk screen (Stage 2)
  talkHeroTitle: string;
  talkHeroSubtitle: string;
  micStartLabel: string;
  micStopLabel: string;
  micRecordingHint: string;
  micMaxDurationHint: string;
  micDeniedTitle: string;
  micDeniedBody: string;
  micUnsupportedBody: string;
  micTooLargeError: string;
  textInputLabel: string;
  textInputPlaceholder: string;
  textExamplesHeading: string;
  textExample1: string;
  textExample2: string;
  sendTextButton: string;
  extractingButton: string;
  extractingFriendlyHint: string;
  responseTimeLabel: string;
  secondsSuffix: string;
  responseTimeTemplate: string;
  understoodHeading: string;
  understoodEmpty: string;
  understoodTranscriptLabel: string;
  convertedUnitTemplate: string;
  spokenUnderstoodTemplate: string;
  spokenMonthlyTotalTemplate: string;
  confirmCorrectButton: string;
  confirmEditButton: string;
  confirmAddingButton: string;
  missingHeading: string;
  followUpHeading: string;
  followUpReplyHint: string;
  speakAgainButton: string;
  stopSpeakingButton: string;
  clearSessionButton: string;
  fallbackToManualButton: string;
  aiUnavailableFallback: string;
  quotaExceededFallback: string;
  rateLimitedFallback: string;
  tryAgainPrompt: string;
  technicalDetailsLabel: string;
  offlineModeNote: string;
  offlineVoiceHint: string;
  // Samples & manual entry
  samplesHeading: string;
  sampleIllustrativeLabel: string;
  loadSampleButton: string;
  loadingSampleButton: string;
  manualHeading: string;
  manualSubtitle: string;
  rowTitleTemplate: string;
  sourceLabel: string;
  sourceWithUnitTemplate: string;
  quantityLabel: string;
  quantityPlaceholder: string;
  unitLabel: string;
  unitAriaTemplate: string;
  basisLabel: string;
  noteLabel: string;
  notePlaceholder: string;
  addSourceButton: string;
  maxEntriesNotice: string;
  removeRowAriaTemplate: string;
  calculateButton: string;
  calculatingButton: string;
  clearFormButton: string;
  entryCountTemplate: string;
  // Results screen
  resultsHeading: string;
  backToEditButton: string;
  editSampleButton: string;
  monthlyTotalLabel: string;
  tonnesCo2eUnit: string;
  tonnesExplainer: string;
  kgCo2eUnit: string;
  carbonTooltipLabel: string;
  carbonTooltipBody: string;
  resultsPlainHeadlineTemplate: string;
  resultsCarComparisonNote: string;
  resultsNextStepsHeading: string;
  resultsNextStep1Title: string;
  resultsNextStep1Body: string;
  resultsNextStep2Title: string;
  resultsNextStep2Body: string;
  resultsNextStep3Title: string;
  resultsNextStep3Body: string;
  illustrationFootnote: string;
  estimateFootnote: string;
  talkFootnote: string;
  exampleFactoriesFootnote: string;
  biggestSourceTemplate: string;
  donutChartHeading: string;
  donutChartSubtitle: string;
  donutChartShortUnit: string;
  donutChartAriaTemplate: string;
  barChartAriaTemplate: string;
  entriesCountLabel: string;
  sourcesCountLabel: string;
  reviewBadgeText: string;
  reviewBannerExplain: string;
  verifiedStatusLabel: string;
  sampleBannerTitle: string;
  sampleBannerHeadingTemplate: string;
  sampleBannerSubtitle: string;
  rankedBreakdownHeading: string;
  rankedBreakdownSubtitle: string;
  rankLabel: string;
  shareOfTotalLabel: string;
  howCalculatedHeading: string;
  howCalculatedSubtitle: string;
  formulaLabel: string;
  formulaText: string;
  factorColumnLabel: string;
  sourceCitationColumnLabel: string;
  statusColumnLabel: string;
  versionPrefix: string;
  honestLimitsHeading: string;
  honestLimitsBody: string;
  emptyResultsTitle: string;
  emptyResultsBody: string;
  goToCalculatorButton: string;
  goToTalkButton: string;
  networkErrorFallback: string;
  zeroTotalNotice: string;
  // Lookups
  sources: Record<EmissionSourceId, string>;
  units: Record<EmissionUnit, string>;
  convertedUnits: Record<string, string>;
  factorUnits: Record<EmissionSourceId, string>;
  factorVersionText: Record<EmissionSourceId, string>;
  basis: Record<DataBasis, string>;
  basisHelp: Record<DataBasis, string>;
  basisSummary: Record<SourceBasisSummary, string>;
  sampleMeta: Record<
    SampleFactory['id'],
    {
      name: string;
      summary: string;
      mix: string;
    }
  >;
  sampleEntryLabels: Record<string, string>;
  factorSourceText: Record<EmissionSourceId, string>;
  // Stage 4: Advisor, Planner, Action Plan & Explainer
  advisorHeading: string;
  advisorSubtitle: string;
  advisorTargetsTemplate: string;
  advisorEffortLabel: string;
  advisorCostLabel: string;
  advisorLevels: Record<'Low' | 'Medium' | 'High', string>;
  advisorAuditNotice: string;
  advisorTryPlannerButton: string;
  advisorAddChecklistButton: string;
  advisorInChecklistLabel: string;
  explainSimplyButton: string;
  explainingButton: string;
  explainFallbackNote: string;
  explainAriaTemplate: string;
  openPlannerButton: string;
  plannerHeading: string;
  plannerSubtitle: string;
  plannerEmptyTitle: string;
  plannerEmptyBody: string;
  plannerBuilderHeading: string;
  plannerTabSolar: string;
  plannerTabFuelSwitch: string;
  plannerTabPercent: string;
  solarModeKwh: string;
  solarModeKwp: string;
  solarMonthlyKwhLabel: string;
  solarSizeKwpLabel: string;
  solarYieldLabel: string;
  solarYieldHelper: string;
  solarPriceLabel: string;
  solarPricePlaceholder: string;
  fuelOldSourceLabel: string;
  fuelOldQtyLabel: string;
  fuelNewSourceLabel: string;
  fuelNewQtyLabel: string;
  fuelQtyWithUnitTemplate: string;
  fuelNewQtyHelper: string;
  fuelOldPriceLabel: string;
  fuelNewPriceLabel: string;
  percentSourceLabel: string;
  percentValueLabel: string;
  percentAssumptionHelper: string;
  pricePerUnitLabelTemplate: string;
  priceUnits: Record<EmissionUnit, string>;
  optionalPlaceholder: string;
  moneySavedPerMonthTemplate: string;
  extraCostPerMonthTemplate: string;
  addPriceForSavingsHint: string;
  priceAssumptionLabel: string;
  previewScenarioButton: string;
  previewingButton: string;
  addToPlanButton: string;
  emissionsAvoidedLabel: string;
  emissionsIncreaseLabel: string;
  percentOfCurrentTotalLabel: string;
  monthlyMoneySavedLabel: string;
  monthlyExtraCostLabel: string;
  myPlanHeading: string;
  myPlanEmptyBody: string;
  myPlanTotalHeading: string;
  myPlanTotalEmissionsLabel: string;
  myPlanTotalSavingsLabel: string;
  myPlanTotalExtraCostLabel: string;
  inrPerMonthTemplate: string;
  beforeTotalLabel: string;
  afterTotalLabel: string;
  netChangeLabel: string;
  overlapHeadingTemplate: string;
  overlapCappedText: string;
  overlapUncappedText: string;
  removeScenarioAriaTemplate: string;
  scenarioTitleSolarTemplate: string;
  scenarioTitleFuelSwitchTemplate: string;
  scenarioTitlePercentTemplate: string;
  scenarioSummaryTemplate: string;
  scenarioAuditCaution: string;
  scenarioConfirmCaution: string;
  scenarioNeedsReviewCaution: string;
  genericEnergySourceLabel: string;
  checklistHeading: string;
  checklistSubtitle: string;
  checklistEmptyBody: string;
  checklistBucketEmpty: string;
  checklist30Title: string;
  checklist30Sub: string;
  checklist60Title: string;
  checklist60Sub: string;
  checklist90Title: string;
  checklist90Sub: string;
  checklistAfterAuditTag: string;
  checklistDoneLabel: string;
  plannerHonestLimitsHeading: string;
  plannerHonestLimitsBody: string;
  priceFieldNames: Record<PriceFieldKey, string>;
  rowPrefixTemplate: string;
  scenarioPrefixTemplate: string;
  // Demo scenarios, collapsible factors & Buyer report
  sampleNotRealLabel: string;
  howCalculatedTitle: string;
  factorsCountTemplate: string;
  factorStatusVerified: string;
  factorStatusUnderReview: string;
  buyerReportButton: string;
  reportHeading: string;
  reportBackToResults: string;
  reportBackToPlanner: string;
  reportPrintButton: string;
  reportCopyButton: string;
  reportCopiedButton: string;
  reportCopyError: string;
  reportFactoryNameLabel: string;
  reportFactoryNamePlaceholder: string;
  reportFactoryNameUnset: string;
  reportMonthLabel: string;
  reportYearLabel: string;
  reportTotalHeading: string;
  reportTonnesShortUnit: string;
  reportTopSourcesHeading: string;
  reportMyPlanHeading: string;
  reportMyPlanEmpty: string;
  reportEstimatedBannersHeading: string;
  reportEstimatedInputBannerTemplate: string;
  reportEstimatedFactorBannerTemplate: string;
  reportEstimatedPlanBannerTemplate: string;
  reportEstimatedPlanWithSavingsBannerTemplate: string;
  reportEstimatedInlineTag: string;
  reportFooter: string;
  months: Record<
    | '01'
    | '02'
    | '03'
    | '04'
    | '05'
    | '06'
    | '07'
    | '08'
    | '09'
    | '10'
    | '11'
    | '12',
    string
  >;
  reportSummaryHeaderTemplate: string;
  reportSummaryTotalTemplate: string;
  reportSummarySourceLineTemplate: string;
  reportSummaryPlanLineTemplate: string;
  reportSummaryPlanLineWithSavingsTemplate: string;
  reportSummaryFactorLineTemplate: string;
  // Bill photo reading on Talk screen
  billPhotoButton: string;
  billPhotoHint: string;
  billPhotoDropHint: string;
  billPhotoDropActive: string;
  billPhotoPrivacyNote: string;
  billPhotoReading: string;
  billPhotoReadingHint: string;
  billPhotoNotStoredNote: string;
  billPhotoInvalidType: string;
  billPhotoTooLarge: string;
  billPhotoReadFailed: string;
  billPhotoLowConfidenceHint: string;
  billPhotoFieldType: string;
  billPhotoFieldQuantity: string;
  billPhotoFieldUnit: string;
  billPhotoFieldMonth: string;
  billPhotoFieldAmount: string;
  billPhotoSelectTypePlaceholder: string;
  billPhotoMonthPlaceholder: string;
  billPhotoAmountPlaceholder: string;
  billPhotoConfirmValidation: string;
  billTypes: Record<'electricity' | 'diesel' | 'coal' | 'lpg', string>;
  confidenceLabels: Record<'high' | 'medium' | 'low', string>;
  // Try with a sample bill on Talk screen
  sampleBillHeading: string;
  sampleElectricityBillButton: string;
  sampleDieselInvoiceButton: string;
  sampleBillPreviewTitleElectricity: string;
  sampleBillPreviewTitleDiesel: string;
  sampleBillPreviewNote: string;
  sampleBillDownloadButton: string;
  sampleBillUseNowButton: string;
  sampleBillClosePreview: string;
  // Marketplace tab (Demo)
  marketplaceHeading: string;
  marketplaceSubtitle: string;
  marketplaceDemoBanner: string;
  marketplaceVendorCategories: Record<
    | 'solar_installer'
    | 'efficient_boilers'
    | 'fuel_supplier'
    | 'energy_auditor'
    | 'waste_heat_recovery'
    | 'tree_partner',
    string
  >;
  marketplaceFilterAllCategories: string;
  marketplaceFilterAllLabel: string;
  marketplaceCategoryCountTemplate: string;
  marketplaceFilterAllCities: string;
  marketplaceFilterCategoryLabel: string;
  marketplaceFilterCityLabel: string;
  marketplaceSearchLabel: string;
  marketplaceSearchPlaceholder: string;
  marketplaceNoVendorsMatch: string;
  marketplaceRecommendedHeading: string;
  marketplaceRecommendedSubtitle: string;
  marketplaceMatchesPlanTemplate: string;
  marketplaceMatchesTreesLabel: string;
  marketplaceGreenPromiseLabel: string;
  marketplaceCertificationsLabel: string;
  marketplaceSelfDeclaredTag: string;
  marketplaceNewUnverifiedTag: string;
  marketplaceNoCertificationsListed: string;
  marketplaceRequestQuoteButton: string;
  marketplaceAreYouVendorButton: string;
  // Request quote modal & My requests
  marketplaceQuoteModalTitleTemplate: string;
  marketplaceQuoteDemoNote: string;
  marketplaceQuoteNameLabel: string;
  marketplaceQuoteFactoryLabel: string;
  marketplaceQuoteContactLabel: string;
  marketplaceQuoteMessageLabel: string;
  marketplaceQuotePrefillWithPlanTemplate: string;
  marketplaceQuotePrefillGenericTemplate: string;
  marketplaceQuoteSubmitButton: string;
  marketplaceQuoteCancelButton: string;
  marketplaceQuoteSavedToast: string;
  marketplaceQuoteValidationError: string;
  marketplaceMyRequestsHeading: string;
  marketplaceMyRequestsEmpty: string;
  // Vendor listing modal
  marketplaceVendorModalTitle: string;
  marketplaceVendorModalNote: string;
  marketplaceVendorNameLabel: string;
  marketplaceVendorCategoryLabel: string;
  marketplaceVendorCityLabel: string;
  marketplaceVendorOfferLabel: string;
  marketplaceVendorPromiseLabel: string;
  marketplaceVendorCertsLabel: string;
  marketplaceVendorCertsPlaceholder: string;
  marketplaceVendorSubmitButton: string;
  marketplaceVendorSavedToast: string;
  marketplaceVendorValidationError: string;
  // Tree adoption card
  marketplaceTreesHeading: string;
  marketplaceTreesSubtitle: string;
  marketplaceTreesCountLabel: string;
  marketplaceTreesCustomLabel: string;
  marketplaceTreesAssumptionLabel: string;
  marketplaceTreesAssumptionNote: string;
  marketplaceTreesEstimateTemplate: string;
  marketplaceTreesPledgeButton: string;
  marketplaceTreesPledgedToastTemplate: string;
  marketplaceTreesDisclaimer: string;
  marketplaceTreesValidationError: string;
  marketplaceTreesUnitLabel: string;
  // Green Points card
  marketplacePointsHeading: string;
  marketplacePointsBalanceUnit: string;
  marketplacePointsNextGoalTemplate: string;
  marketplacePointsDisclaimer: string;
  marketplacePointsHowEarnedHeading: string;
  marketplacePointsEmpty: string;
  marketplacePointsRulePlan: string;
  marketplacePointsRuleBill: string;
  marketplacePointsRuleTrees: string;
  marketplacePointsRuleQuote: string;
  marketplacePointsEarnedPlanTemplate: string;
  marketplacePointsEarnedBillsTemplate: string;
  marketplacePointsEarnedTreesTemplate: string;
  marketplacePointsEarnedQuotesTemplate: string;
  // Everything in one place on My plan + CSV
  myPlanEverythingHeading: string;
  myPlanTreesPledgedLabel: string;
  myPlanTreeBatchLineTemplate: string;
  myPlanRemoveTreePledgeAria: string;
  myPlanQuoteRequestsLabel: string;
  myPlanGreenPointsLabel: string;
  myPlanDownloadCsvButton: string;
  myPlanOpenMarketplaceButton: string;
  csvSectionHeader: string;
  csvItemHeader: string;
  csvEmissionsHeader: string;
  csvSavingsHeader: string;
  csvNotesHeader: string;
  csvSummarySection: string;
  csvPlanSection: string;
  csvTreesSection: string;
  csvQuotesSection: string;
  mission: {
    screenTitle: string;
    screenSubtitle: string;
    inputPlaceholder: string;
    talkButton: string;
    stopTalkButton: string;
    photoButton: string;
    runButton: string;
    newMissionButton: string;
    detailsButton: string;
    closeDetailsLabel: string;
    demoChipsLabel: string;
    photoAttachedTemplate: string;
    removePhotoButton: string;
    sampleBillsToggle: string;
    agentTeamHeading: string;
    statusWaiting: string;
    statusWorking: string;
    statusDone: string;
    statusNeedsYou: string;
    howThisAgentWorksLabel: string;
    technicalDetailsLabel: string;
    offlineCheckMessage: string;
    calculatorNoAiBadge: string;
    agents: Record<
      | 'listener'
      | 'bill_reader'
      | 'auditor'
      | 'calculator'
      | 'advisor'
      | 'sourcing'
      | 'reporter',
      {
        name: string;
        job: string;
        howItWorks: string;
      }
    >;
    listenerDemoSummaryTemplate: string;
    listenerFoundSummaryTemplate: string;
    listenerPhotoOnlySummary: string;
    listenerNoEntriesSummary: string;
    billReaderSummaryTemplate: string;
    billReaderFailedSummary: string;
    billReaderAmountTemplate: string;
    auditorPassedTemplate: string;
    auditorConfirmButton: string;
    auditorAddRowButton: string;
    auditorEditInputsButton: string;
    auditorMonthLabel: string;
    auditorYearLabel: string;
    auditorValidationError: string;
    auditorIssues: Record<
      | 'no_entries'
      | 'invalid_quantity'
      | 'odd_value'
      | 'unit_mismatch'
      | 'missing_month'
      | 'low_confidence_bill'
      | 'bill_confirm'
      | 'voice_confirm'
      | 'listener_missing'
      | 'offline_check',
      string
    >;
    voiceNothingHeard: string;
    voiceTranscriptLabel: string;
    voiceReReadButton: string;
    listenerTranscriptTemplate: string;
    calculatorSummaryTemplate: string;
    advisorSummaryTemplate: string;
    advisorNoCutsSummary: string;
    advisorCutSavingsTemplate: string;
    sourcingSummaryTemplate: string;
    sourcingNoMatchSummary: string;
    sourcingRequestQuoteButton: string;
    sourcingRequestedLabel: string;
    sourcingMatchesCutTemplate: string;
    reporterSummary: string;
    reporterDownloadCsv: string;
    reporterDownloadJson: string;
    reporterViewReport: string;
    summaryTotalCarbonLabel: string;
    summaryTotalSavingsLabel: string;
    summaryAgentsRunLabel: string;
    summaryTotalTimeLabel: string;
    summaryAgentsCountTemplate: string;
    summarySavingsTemplate: string;
    detailsDrawerTitle: string;
    detailsTabResults: string;
    detailsTabPlanner: string;
    detailsTabMarketplace: string;
    detailsTabReport: string;
    detailsTabManual: string;
    moreButton: string;
    stepBarLabel: string;
    step1Label: string;
    step2Label: string;
    step3Label: string;
    step1Heading: string;
    step1GoButton: string;
    whatCanISayBadge: string;
    trySayingHeading: string;
    speakThisHint: string;
    listeningSayLikeHeading: string;
    exampleLangLabels: {
      hinglish: string;
      hindi: string;
      english: string;
    };
    noNumbersTryExamplesHeading: string;
    step2Heading: string;
    step2TapToExpandHint: string;
    step2ViewPlanButton: string;
    step3TotalHeading: string;
    step3TonnesKgTemplate: string;
    step3WhatIfHeading: string;
    step3WhatIfSubtitle: string;
    step3ReduceByTemplate: string;
    step3ActionOnLabel: string;
    step3ActionOffLabel: string;
    step3RowKgSavedTemplate: string;
    step3RowRupeesSavedTemplate: string;
    step3PriceSectionLabel: string;
    step3PricePlaceholder: string;
    step3PricePerUnitTemplate: string;
    step3BeforeLabel: string;
    step3AfterLabel: string;
    step3PercentDropTemplate: string;
    step3NoDropYet: string;
    step3TotalKgSavedTemplate: string;
    step3TotalRupeesSavedTemplate: string;
    step3AddOwnHeading: string;
    step3AddOwnButton: string;
    step3AddOwnSourceLabel: string;
    step3AddOwnPercentLabel: string;
    step3AddOwnNameLabel: string;
    step3AddOwnNamePlaceholder: string;
    step3AddOwnSubmit: string;
    step3AddOwnNameError: string;
    step3RemoveActionLabel: string;
    step3GeminiNote: string;
    step3SavePlanButton: string;
    step3PlanSavedToast: string;
    step3DownloadCsvButton: string;
    step3FindVendorsButton: string;
    step3StartAgainButton: string;
    step3SavedPlanNotice: string;
    step3YourActionTag: string;
    step3GeminiTag: string;
    sampleSectionHeading: string;
    sampleElecTitle: string;
    sampleElecMeta: string;
    sampleDieselTitle: string;
    sampleDieselMeta: string;
    downloadSampleBillLink: string;
    samplePreviewTitle: string;
    samplePreviewUseButton: string;
    downloadSampleCsvLink: string;
    uploadCsvJsonButton: string;
    uploadCsvJsonErrorFormat: string;
    uploadCsvJsonErrorTooLarge: string;
    uploadCsvJsonErrorNoRows: string;
    listenerFileSummaryTemplate: string;
    sampleBillFootnote: string;
    step3MyPlanHeading: string;
    step3MyPlanEmpty: string;
    step3MyPlanCombinedTotalLabel: string;
    step3VendorsHeading: string;
    step3VendorsSubtitle: string;
    step3VendorsEmpty: string;
    step3VendorsBrowseAllButton: string;
    step3PlantTreesHeading: string;
    step3PlantTreesNote: string;
    step3BuyerReportHeading: string;
    step3BuyerReportSubtitle: string;
    step3BuyerReportDownloadButton: string;
    step3CarbonChartHeading: string;
    step3DownloadsHeading: string;
    step3DownloadResultsCsvButton: string;
    step3DownloadResultsJsonButton: string;
    moreMenuTitle: string;
    moreBackToMission: string;
    moreItemMarketplace: string;
    moreItemMarketplaceDesc: string;
    moreItemMyPlan: string;
    moreItemMyPlanDesc: string;
    moreItemTreesPoints: string;
    moreItemTreesPointsDesc: string;
    moreItemBuyerReport: string;
    moreItemBuyerReportDesc: string;
    moreItemHowCalculated: string;
    moreItemHowCalculatedDesc: string;
    moreItemSampleBills: string;
    moreItemSampleBillsDesc: string;
    moreItemUploadData: string;
    moreItemUploadDataDesc: string;
    moreItemLanguage: string;
    moreItemLanguageDesc: string;
    moreItemAbout: string;
    moreItemAboutDesc: string;
    moreLanguageHeading: string;
    moreLanguageEnglishDesc: string;
    moreLanguageHindiDesc: string;
    moreUploadColumnsNote: string;
    moreHowCalcAllFactorsNote: string;
    moreAboutHeading: string;
    moreAboutIntro: string;
    moreAboutPoint1Title: string;
    moreAboutPoint1Body: string;
    moreAboutPoint2Title: string;
    moreAboutPoint2Body: string;
    moreAboutPoint3Title: string;
    moreAboutPoint3Body: string;
    moreSampleFactoriesHeading: string;
    moreTreesPledgedListHeading: string;
    step3CreateDetailedReportButton: string;
    moreItemDetailedReport: string;
    moreItemDetailedReportDesc: string;
    detailedReportFormHeading: string;
    detailedReportFormSubtitle: string;
    detailedReportPrivacyNote: string;
    detailedReportBusinessNameLabel: string;
    detailedReportBusinessNamePlaceholder: string;
    detailedReportBusinessNameError: string;
    detailedReportOwnerNameLabel: string;
    detailedReportOwnerNamePlaceholder: string;
    detailedReportLocationLabel: string;
    detailedReportLocationPlaceholder: string;
    detailedReportIndustryLabel: string;
    detailedReportIndustryPlaceholder: string;
    detailedReportUdyamLabel: string;
    detailedReportUdyamPlaceholder: string;
    detailedReportPeriodLabel: string;
    detailedReportPeriodPlaceholder: string;
    detailedReportPreparedForLabel: string;
    detailedReportPreparedForBank: string;
    detailedReportPreparedForGov: string;
    detailedReportPreparedForBuyer: string;
    detailedReportPreparedForOther: string;
    detailedReportGenerateButton: string;
    detailedReportEditDetailsButton: string;
    detailedReportDownloadPdfButton: string;
    detailedReportGeneratingPdfButton: string;
    detailedReportPdfError: string;
    detailedReportDownloadCsvButton: string;
    detailedReportPrintButton: string;
    detailedReportPreviewBadge: string;
    detailedReportDemoBanner: string;
    detailedReportCoverTitle: string;
    detailedReportIdLabel: string;
    detailedReportGeneratedDateLabel: string;
    detailedReportSummaryHeading: string;
    detailedReportTotalEmissionsLabel: string;
    detailedReportBiggestSourceLabel: string;
    detailedReportPlannedCutLabel: string;
    detailedReportRupeesSavedLabel: string;
    detailedReportEmissionsTableHeading: string;
    detailedReportColSource: string;
    detailedReportColQty: string;
    detailedReportColUnit: string;
    detailedReportColKgCo2: string;
    detailedReportColShare: string;
    detailedReportPlanHeading: string;
    detailedReportPlanEmpty: string;
    detailedReportColAction: string;
    detailedReportColCut: string;
    detailedReportColKgSaved: string;
    detailedReportColRupeesSaved: string;
    detailedReportColEffort: string;
    detailedReportEffortLow: string;
    detailedReportEffortMedium: string;
    detailedReportEffortHigh: string;
    detailedReportBeforeAfterHeading: string;
    detailedReportGreenActionsHeading: string;
    detailedReportTreesPledgedLabel: string;
    detailedReportTreesNone: string;
    detailedReportGreenPointsLabel: string;
    detailedReportMethodologyHeading: string;
    detailedReportFormulaNotice: string;
    detailedReportColFactor: string;
    detailedReportColFactorSource: string;
    detailedReportColVersion: string;
    detailedReportBasisHeading: string;
    detailedReportBasisBody: string;
    detailedReportDeclarationHeading: string;
    detailedReportDeclarationText: string;
    detailedReportSignatureLabel: string;
    detailedReportDateLabel: string;
    detailedReportFooterGenerated: string;
    detailedReportFooterPageTemplate: string;
    // Green Points ledger, caps, and "What your points can be used for"
    gpLedgerHeading: string;
    gpLedgerColDate: string;
    gpLedgerColAction: string;
    gpLedgerColPoints: string;
    gpLedgerColEvidence: string;
    gpEvidenceSelfReported: string;
    gpEvidenceDocumentAdded: string;
    gpEvidenceThirdParty: string;
    gpNotAvailableYet: string;
    gpCappedBadge: string;
    gpRulePlanCap: string;
    gpRuleBillCap: string;
    gpRuleTreeCap: string;
    gpRuleQuoteCap: string;
    gpActionPlanTemplate: string;
    gpActionBillConfirmed: string;
    gpActionTreeTemplate: string;
    gpActionQuoteTemplate: string;
    gpUsesHeading: string;
    gpUsesTodayTitle: string;
    gpUsesTodayBody: string;
    gpUsesDownloadCsvButton: string;
    gpUsesPdfIncludedNote: string;
    gpUsesPlannedTitle: string;
    gpUsesPlannedDisclaimer: string;
    gpUsesPlannedItemLoans: string;
    gpUsesPlannedItemDiscounts: string;
    gpUsesPlannedItemPriority: string;
    gpTotalRowLabel: string;
    // Green Plan Certificate
    step3GenerateCertificateButton: string;
    moreItemCertificate: string;
    moreItemCertificateDesc: string;
    certFormHeading: string;
    certFormSubtitle: string;
    certGenerateButton: string;
    certPreviewBadge: string;
    certTitle: string;
    certHeadlineTemplate: string;
    certBaselineLabel: string;
    certPlannedReductionLabel: string;
    certMonthlyRupeesLabel: string;
    certActionsHeading: string;
    certActionsEmpty: string;
    certPointsHeading: string;
    certEvidenceSummaryLabel: string;
    certIdLabel: string;
    certFingerprintLabel: string;
    certFingerprintNote: string;
    certOwnerSignatureLabel: string;
    certBottomDisclaimer: string;
    certCopySummaryButton: string;
    certCopiedToast: string;
    certMonthLabel: string;
    certMonthPlaceholder: string;
  };
  serverErrors: Record<ServerErrorKey, string>;
}

export const TRANSLATIONS: Record<Language, TranslationBundle> = {
  en: {
    appName: 'GreenAwaaz',
    appTitle: 'GreenAwaaz — MSME Emissions Calculator',
    primaryNavAria: 'Primary navigation',
    navHome: 'Home',
    navTalk: 'Talk',
    navResults: 'Results',
    navPlanner: 'Planner',
    navMarketplace: 'Marketplace',
    langToggleLabel: 'Switch language',
    heroPromisePrimary: 'Bol kar apni factory ka carbon jaanein',
    heroPromiseSecondary:
      'Speak or type your monthly electricity and fuel bills. See your carbon footprint in minutes.',
    heroMicButtonLabel: 'Tap to speak',
    heroMicButtonSub: 'Hindi, English or Hinglish · up to 20s',
    heroManualJumpLabel: 'Or type bills yourself below',
    talkHeroTitle: 'Tell us your monthly fuel and electricity',
    talkHeroSubtitle:
      'Tap the mic and speak in Hindi, English, or Hinglish—or type below. You always check the numbers before we calculate.',
    micStartLabel: 'Tap to speak',
    micStopLabel: 'Tap to stop',
    micRecordingHint: 'Listening… tap again when done',
    micMaxDurationHint: 'Tap once to start, tap again to stop · max 20s',
    micDeniedTitle: 'Mic is turned off for this site',
    micDeniedBody:
      'No problem! Turn on mic access in your browser, or type in the box below—it works the same way.',
    micUnsupportedBody:
      'Voice recording is not available on this device. Type your monthly bills in the box below in Hindi, English, or Hinglish.',
    micTooLargeError:
      'That recording was too large (over 2 MB). Try a shorter clip under 20 seconds, or type below.',
    textInputLabel: 'Type in Hindi, English or both',
    textInputPlaceholder:
      'e.g. Is mahine 650 litre diesel aur 14500 unit bijli',
    textExamplesHeading: 'Tap an example or say it aloud:',
    textExample1: 'Is mahine 650 litre diesel aur 14500 unit bijli',
    textExample2: 'We used 18 tonnes of coal',
    sendTextButton: 'Check my numbers',
    extractingButton: 'Reading your numbers…',
    extractingFriendlyHint:
      'One moment while we pick out each fuel and amount.',
    responseTimeLabel: 'Time taken:',
    secondsSuffix: 's',
    responseTimeTemplate: 'Time taken: {seconds} s',
    understoodHeading: 'I understood:',
    understoodEmpty:
      'We did not catch any fuel or electricity numbers yet. Try answering below or speak again.',
    understoodTranscriptLabel: 'Heard:',
    convertedUnitTemplate: 'from {quantity} {unit}',
    spokenUnderstoodTemplate: 'I understood: {items}.',
    spokenMonthlyTotalTemplate:
      "Your factory's monthly total is {tonnes} tonnes of carbon emissions.",
    confirmCorrectButton: 'Looks right',
    confirmEditButton: 'Edit',
    confirmAddingButton: 'Calculating…',
    missingHeading: 'Still needed',
    followUpHeading: 'Quick question',
    followUpReplyHint:
      'Reply by mic or text—we will keep the numbers above.',
    speakAgainButton: 'Read aloud',
    stopSpeakingButton: 'Stop voice',
    clearSessionButton: 'Start fresh',
    fallbackToManualButton: 'Enter bills myself',
    aiUnavailableFallback:
      'Our voice helper is taking a quick break. You can type your bills in the form instead.',
    quotaExceededFallback:
      'Our voice helper is busy right now. Type your bills in the form for the exact same result.',
    rateLimitedFallback:
      'That was a bit fast! Wait a few seconds and try again, or use the manual form.',
    tryAgainPrompt:
      'A few numbers were unclear. Please say them once more, or tap Edit to fix them.',
    technicalDetailsLabel: 'Technical details',
    offlineModeNote: 'Offline mode: please check the numbers below',
    offlineVoiceHint:
      'Voice is offline right now—type your numbers in the box below or open the manual form.',
    samplesHeading: 'Try an example factory*',
    sampleIllustrativeLabel: 'Example numbers*',
    loadSampleButton: 'Try this factory*',
    loadingSampleButton: 'Loading…',
    manualHeading: 'Enter your monthly bills',
    manualSubtitle:
      'Add each monthly electricity or fuel bill. Mark if it came from a bill/meter or is your best guess.',
    rowTitleTemplate: 'Entry {row}',
    sourceLabel: 'Fuel or electricity',
    sourceWithUnitTemplate: '{source} ({unit})',
    quantityLabel: 'Monthly amount',
    quantityPlaceholder: 'e.g. 12000',
    unitLabel: 'Unit',
    unitAriaTemplate: 'Unit: {unit}',
    basisLabel: 'Where did this number come from?',
    noteLabel: 'Machine or bill note (optional)',
    notePlaceholder: 'e.g. Main boiler, DG set #1',
    addSourceButton: 'Add another fuel',
    maxEntriesNotice: 'You have reached the 50-entry limit.',
    removeRowAriaTemplate: 'Remove entry {row}',
    calculateButton: 'See my monthly carbon',
    calculatingButton: 'Calculating…',
    clearFormButton: 'Reset',
    entryCountTemplate: '{count} of {max} entries',
    resultsHeading: 'Your monthly carbon report',
    backToEditButton: 'Edit numbers',
    editSampleButton: 'Put in my own bills',
    monthlyTotalLabel: 'Total CO₂ (carbon) emissions this month',
    tonnesCo2eUnit: 'tonnes CO₂ (carbon) emissions',
    tonnesExplainer:
      '1 tonne = 1,000 kg of CO₂ (carbon) emissions. Lower is cleaner for the air and often saves money too.',
    kgCo2eUnit: 'kg CO₂ (carbon)',
    carbonTooltipLabel: 'What is this?',
    carbonTooltipBody:
      'CO₂ (carbon) emissions are the heat-trapping gases released when you burn fuel or use electricity from the grid.',
    resultsPlainHeadlineTemplate:
      'Your biggest source is {source}: about {tonnes} tonnes of carbon a month. That is roughly like {count} cars driven for a year.',
    resultsCarComparisonNote:
      'Rough comparison: 1 car makes about 4.6 tonnes of carbon in a year.',
    resultsNextStepsHeading: 'What should I do next?',
    resultsNextStep1Title: '1. Check your numbers',
    resultsNextStep1Body: 'Review or update your monthly fuel and electricity bills.',
    resultsNextStep2Title: '2. See ways to cut',
    resultsNextStep2Body: 'Test solar, cleaner fuel, or small savings in your plan.',
    resultsNextStep3Title: '3. Ask a vendor for a quote',
    resultsNextStep3Body: 'Browse clean-energy helpers matched to your plan.',
    illustrationFootnote:
      '* Vendors, tree pledges and Green Points are for illustration. They are not real businesses, carbon credits or money.',
    estimateFootnote:
      '* Numbers are estimates from standard factors. Amber * means we are still checking that factor. Confirm with an energy audit.',
    talkFootnote:
      '* Sample bills are made-up examples. Your own bill is read once and never saved.',
    exampleFactoriesFootnote:
      '* Example factories are for illustration only, not real factories.',
    biggestSourceTemplate: 'Biggest source: {source} ({percent}%)',
    donutChartHeading: 'Where your carbon comes from',
    donutChartSubtitle: 'Monthly total in tonnes of CO₂ (carbon) emissions',
    donutChartShortUnit: 'tonnes CO₂',
    donutChartAriaTemplate: 'Share by source: {summary}',
    barChartAriaTemplate:
      '{source}: {percent}% of total, {tonnes} tonnes CO₂ (carbon)',
    entriesCountLabel: 'entries',
    sourcesCountLabel: 'sources',
    reviewBadgeText: 'Estimate: we are still checking this number',
    reviewBannerExplain:
      'One or more fuels here use an early estimate we are still checking. Treat this total as a rough guide.',
    verifiedStatusLabel: 'Checked factor',
    sampleBannerTitle: 'Example factory*',
    sampleBannerHeadingTemplate: '{name}*',
    sampleBannerSubtitle:
      'These are example numbers so you can see how GreenAwaaz works. Tap the button to enter your own bills.',
    rankedBreakdownHeading: 'Breakdown by fuel and power (biggest first)',
    rankedBreakdownSubtitle:
      'See where most of your monthly carbon comes from.',
    rankLabel: 'Rank',
    shareOfTotalLabel: 'of total',
    howCalculatedHeading: 'How we did the maths',
    howCalculatedSubtitle:
      'Open, simple maths—every number and source used above.',
    formulaLabel: 'Simple formula',
    formulaText:
      'kg CO₂ (carbon) = Amount × Factor · Tonnes = kg ÷ 1,000',
    factorColumnLabel: 'Factor',
    sourceCitationColumnLabel: 'Source & version',
    statusColumnLabel: 'Status',
    versionPrefix: 'Version:',
    honestLimitsHeading: 'Good to know',
    honestLimitsBody:
      'These numbers are helpful estimates from standard factors, not an official audit. Real emissions change with fuel quality and machines. Confirm with an energy audit before big spending.',
    emptyResultsTitle: 'No data yet',
    emptyResultsBody:
      'Start by telling us your monthly fuel and electricity.',
    goToCalculatorButton: 'Enter bills myself',
    goToTalkButton: 'Tell us your bills',
    networkErrorFallback:
      'Could not reach the server right now. Check your internet and try again.',
    zeroTotalNotice:
      'Every amount entered is zero, so your monthly total is 0 tonnes of CO₂ (carbon) emissions.',
    sources: {
      grid_electricity: 'Electricity from the grid',
      diesel: 'Diesel',
      petrol: 'Petrol',
      lpg: 'LPG',
      coal: 'Coal',
      piped_natural_gas: 'Piped natural gas (PNG)',
    },
    units: {
      kWh: 'kWh',
      litres: 'litres',
      kg: 'kg',
      SCM: 'SCM',
    },
    convertedUnits: {
      kWh: 'kWh',
      MWh: 'MWh',
      units: 'units',
      litres: 'litres',
      kilolitres: 'kilolitres',
      millilitres: 'millilitres',
      kg: 'kg',
      tonnes: 'tonnes',
      quintals: 'quintals',
      grams: 'grams',
      SCM: 'SCM',
    },
    factorUnits: {
      grid_electricity: 'kg CO₂ per kWh',
      diesel: 'kg CO₂ per litre',
      petrol: 'kg CO₂ per litre',
      lpg: 'kg CO₂ per kg',
      coal: 'kg CO₂ per kg',
      piped_natural_gas: 'kg CO₂ per SCM',
    },
    factorVersionText: {
      grid_electricity: 'CEA v20.0 (FY2023-24)',
      diesel: 'India GHG Program / IPCC 2006',
      petrol: 'India GHG Program / IPCC 2006',
      lpg: 'IPCC 2006 default',
      coal: 'IPCC 2006 default (rough)',
      piped_natural_gas: 'IPCC 2006 default (rough)',
    },
    basis: {
      measured: 'Measured',
      estimated: 'Estimated',
    },
    basisHelp: {
      measured: 'From a bill or meter',
      estimated: 'Your best guess',
    },
    basisSummary: {
      measured: 'From a bill or meter',
      estimated: 'Your best guess',
      mixed: 'Bill & guess mixed',
    },
    sampleMeta: {
      textile_dyeing: {
        name: 'Textile dyeing unit',
        summary: 'Coal boiler, grid electricity, and backup diesel generator.',
        mix: 'Coal 18,000 kg · Grid power 14,500 kWh · Diesel 650 L',
      },
      small_foundry: {
        name: 'Small foundry',
        summary: 'Electric furnace, LPG heating, and backup diesel generator.',
        mix: 'Grid power 32,000 kWh · LPG 850 kg · Diesel 420 L',
      },
      packaging_unit: {
        name: 'Packaging unit',
        summary: 'Grid power box line, backup generator, and LPG forklift.',
        mix: 'Grid power 9,200 kWh · Diesel 380 L · LPG 240 kg',
      },
      dyeing_unit: {
        name: 'Dyeing unit',
        summary: 'Coal steam boiler and electricity from the grid.',
        mix: 'Coal 18,000 kg · Grid power 9,000 kWh',
      },
      foundry: {
        name: 'Foundry',
        summary: 'Electric furnace and backup diesel generator.',
        mix: 'Grid power 42,000 kWh · Diesel 650 L',
      },
      bakery: {
        name: 'Bakery',
        summary: 'LPG ovens and electricity from the grid for mixers.',
        mix: 'LPG 600 kg · Grid power 3,500 kWh',
      },
    },
    sampleEntryLabels: {
      'Coal-fired steam boiler': 'Coal-fired steam boiler',
      'Dyeing jiggers, pumps & lighting': 'Dyeing jiggers, pumps & lighting',
      'Backup diesel generator': 'Backup diesel generator',
      'Induction furnace & workshop power':
        'Induction furnace & workshop power',
      'Ladle preheating & core baking': 'Ladle preheating & core baking',
      'Corrugation & die-cutting lines': 'Corrugation & die-cutting lines',
      'LPG warehouse forklift': 'LPG warehouse forklift',
      'Bakery ovens & burners': 'Bakery ovens & burners',
      'Mixers, chillers & lighting': 'Mixers, chillers & lighting',
    },
    factorSourceText: {
      grid_electricity:
        'CEA CO2 Baseline Database v20.0, FY2023-24, all-India weighted average',
      diesel: 'IPCC factor as cited by India GHG Program',
      petrol: 'IPCC factor as cited by India GHG Program',
      lpg: 'IPCC 2006 default',
      coal: 'IPCC 2006 default on typical Indian thermal coal, approximate',
      piped_natural_gas: 'IPCC 2006 default, approximate',
    },
    advisorHeading: 'Your easiest ways to cut carbon',
    advisorSubtitle:
      'Simple steps matched to your biggest fuel and power use, easiest ones first.',
    advisorTargetsTemplate: 'Targets: {source} ({percent}%)',
    advisorEffortLabel: 'Effort:',
    advisorCostLabel: 'Cost:',
    advisorLevels: {
      Low: 'Low',
      Medium: 'Medium',
      High: 'High',
    },
    advisorAuditNotice: 'Check with an energy auditor before spending',
    advisorTryPlannerButton: 'Test in Planner',
    advisorAddChecklistButton: 'Add to 30/60/90 checklist',
    advisorInChecklistLabel: 'Added to checklist',
    explainSimplyButton: 'Explain simply',
    explainingButton: 'Explaining…',
    explainFallbackNote: 'Showing plain guide',
    explainAriaTemplate: 'Explain simply: {title}',
    openPlannerButton: 'Open Planner',
    plannerHeading: 'Plan how to cut carbon and bills',
    plannerSubtitle:
      'Test rooftop solar, cleaner fuels, or small savings. Every number is calculated from standard factors and your own inputs.',
    plannerEmptyTitle: 'No data yet',
    plannerEmptyBody:
      'Start by telling us your monthly fuel and electricity. Then test ways to cut bills and carbon here.',
    plannerBuilderHeading: 'Test a saving idea',
    plannerTabSolar: 'Rooftop solar',
    plannerTabFuelSwitch: 'Change fuel',
    plannerTabPercent: 'Cut usage (%)',
    solarModeKwh: 'Monthly solar units (kWh)',
    solarModeKwp: 'System size (kWp)',
    solarMonthlyKwhLabel: 'Expected solar units per month (kWh)',
    solarSizeKwpLabel: 'Solar system size (kWp)',
    solarYieldLabel: 'Units per kWp per month',
    solarYieldHelper:
      'Default: 120 kWh per kWp each month',
    solarPriceLabel: 'Electricity price (₹ per kWh, optional)',
    solarPricePlaceholder: 'e.g. 9.5',
    fuelOldSourceLabel: 'Old fuel you want to reduce',
    fuelOldQtyLabel: 'Old fuel cut per month',
    fuelNewSourceLabel: 'New cleaner fuel',
    fuelNewQtyLabel: 'New fuel needed per month',
    fuelQtyWithUnitTemplate: '{label} ({unit})',
    fuelNewQtyHelper:
      'Type the monthly amount from a supplier quote',
    fuelOldPriceLabel: 'Old fuel price (₹ per unit, optional)',
    fuelNewPriceLabel: 'New fuel price (₹ per unit, optional)',
    percentSourceLabel: 'Fuel or electricity to cut',
    percentValueLabel: 'How much % do you expect to cut?',
    percentAssumptionHelper: 'Your own guess; confirm with an energy audit',
    pricePerUnitLabelTemplate: 'Your price per unit (₹) — {source} (₹/{unit})',
    priceUnits: {
      kWh: 'kWh',
      litres: 'litre',
      kg: 'kg',
      SCM: 'SCM',
    },
    optionalPlaceholder: 'Optional',
    moneySavedPerMonthTemplate: 'Money saved: ₹{amount} per month',
    extraCostPerMonthTemplate: 'Extra cost: ₹{amount} per month',
    addPriceForSavingsHint: 'Add your price to see rupee savings',
    priceAssumptionLabel:
      'Based on the price you typed; confirm with an energy audit',
    previewScenarioButton: 'See the savings',
    previewingButton: 'Calculating…',
    addToPlanButton: 'Add to My plan',
    emissionsAvoidedLabel: 'Carbon avoided',
    emissionsIncreaseLabel: 'Carbon increase',
    percentOfCurrentTotalLabel: 'of current total',
    monthlyMoneySavedLabel: 'Estimated monthly saving',
    monthlyExtraCostLabel: 'Estimated extra monthly cost',
    myPlanHeading: 'My plan',
    myPlanEmptyBody:
      'Nothing added to your plan yet. Try solar, a fuel change, or a % cut on the left, then tap "Add to My plan".',
    myPlanTotalHeading: 'My plan total',
    myPlanTotalEmissionsLabel: 'Total carbon avoided',
    myPlanTotalSavingsLabel: 'Total money saved',
    myPlanTotalExtraCostLabel: 'Total extra cost',
    inrPerMonthTemplate: '₹{amount} per month',
    beforeTotalLabel: 'Before (now)',
    afterTotalLabel: 'After My plan',
    netChangeLabel: 'Change',
    overlapHeadingTemplate: 'Overlap note: {source}',
    overlapCappedText:
      'More than one step cuts this same source, so we capped the cut at 100% of its current carbon.',
    overlapUncappedText:
      'More than one step cuts this same source. Real savings may overlap, so check the total with an energy audit.',
    removeScenarioAriaTemplate: 'Remove step: {title}',
    scenarioTitleSolarTemplate: 'Rooftop solar ({kwh} kWh)',
    scenarioTitleFuelSwitchTemplate: 'Change fuel: {oldSource} → {newSource}',
    scenarioTitlePercentTemplate: '{source} (-{percent}%)',
    scenarioSummaryTemplate:
      'With your own numbers for {source}, this step changes monthly carbon by about {kg} kg CO₂ (carbon) ({percent}% of your total).',
    scenarioAuditCaution:
      'Check with a certified energy auditor before big spending.',
    scenarioConfirmCaution:
      'Double-check these numbers with your factory bills or an energy audit.',
    scenarioNeedsReviewCaution:
      'Note: this fuel uses an estimate we are still checking.',
    genericEnergySourceLabel: 'this energy source',
    checklistHeading: '30 / 60 / 90 day action checklist',
    checklistSubtitle:
      'Sorted from easiest to biggest steps. Tick off items as you go.',
    checklistEmptyBody:
      'Add steps to My plan or pick quick wins from Results to build your checklist.',
    checklistBucketEmpty: 'No steps in this phase yet',
    checklist30Title: 'First 30 days',
    checklist30Sub: 'Quick, low-effort wins',
    checklist60Title: 'Next 60 days',
    checklist60Sub: 'Medium steps',
    checklist90Title: '90 days',
    checklist90Sub: 'Bigger investments',
    checklistAfterAuditTag: 'After an energy audit',
    checklistDoneLabel: 'Done',
    plannerHonestLimitsHeading: 'Good to know',
    plannerHonestLimitsBody:
      'All plan numbers are estimates using standard factors and your own guesses. Confirm with an energy audit before big spending.',
    priceFieldNames: {
      electricityPrice: 'Electricity price',
      oldFuelPrice: 'Old fuel price',
      newFuelPrice: 'New fuel price',
      unitPrice: 'Your price per unit',
    },
    rowPrefixTemplate: 'Row {row}: ',
    scenarioPrefixTemplate: 'Step {index}: ',
    sampleNotRealLabel: 'Example factory*',
    howCalculatedTitle: 'How we calculated',
    factorsCountTemplate: '{count} factors used',
    factorStatusVerified: 'Checked',
    factorStatusUnderReview: 'Estimate: still checking',
    buyerReportButton: 'Buyer report',
    reportHeading: 'Monthly Carbon Buyer Report',
    reportBackToResults: 'Back to Results',
    reportBackToPlanner: 'Back to My plan',
    reportPrintButton: 'Print / Save as PDF',
    reportCopyButton: 'Copy summary',
    reportCopiedButton: 'Summary copied',
    reportCopyError:
      'Could not copy automatically. Please select and copy the text.',
    reportFactoryNameLabel: 'Factory name',
    reportFactoryNamePlaceholder: 'Type your factory name',
    reportFactoryNameUnset: 'Not entered',
    reportMonthLabel: 'Month',
    reportYearLabel: 'Year',
    reportTotalHeading: 'Total monthly CO₂ (carbon) emissions',
    reportTonnesShortUnit: 'tonnes CO₂ (carbon)',
    reportTopSourcesHeading: 'Top 3 carbon sources',
    reportMyPlanHeading: 'My plan',
    reportMyPlanEmpty: 'No saving steps added to My plan yet.',
    reportEstimatedBannersHeading: 'Notes on estimated numbers',
    reportEstimatedInputBannerTemplate:
      'Estimated number (your input): {source} ({quantity} {unit}) was entered as your best guess rather than from a bill.',
    reportEstimatedFactorBannerTemplate:
      'Estimated number (still checking): {source} ({kg} kg CO₂) uses a rough factor we are still checking.',
    reportEstimatedPlanBannerTemplate:
      'Estimated number (My plan): {title} ({kg} kg CO₂ avoided) is based on your own guess; confirm with an energy audit.',
    reportEstimatedPlanWithSavingsBannerTemplate:
      'Estimated number (My plan): {title} ({kg} kg CO₂ avoided, ₹{amount} saved/month) is based on your guess and entered price; confirm with an energy audit.',
    reportEstimatedInlineTag: 'Estimated',
    reportFooter:
      '* Numbers are estimates from standard factors. Amber * means we are still checking that factor. Confirm with an energy audit. These figures are for guidance only and not an official or verified carbon audit.',
    months: {
      '01': 'January',
      '02': 'February',
      '03': 'March',
      '04': 'April',
      '05': 'May',
      '06': 'June',
      '07': 'July',
      '08': 'August',
      '09': 'September',
      '10': 'October',
      '11': 'November',
      '12': 'December',
    },
    reportSummaryHeaderTemplate: 'GreenAwaaz Buyer Report — {name} ({label})',
    reportSummaryTotalTemplate:
      'Total monthly CO₂ (carbon) emissions: {tonnes} tonnes ({kg} kg)',
    reportSummarySourceLineTemplate:
      '{row}. {source}: {percent}% ({tonnes} tonnes, {quantity} {unit})',
    reportSummaryPlanLineTemplate: '- {title}: {kg} kg CO₂ avoided',
    reportSummaryPlanLineWithSavingsTemplate:
      '- {title}: {kg} kg CO₂ avoided | Money saved: ₹{amount} per month',
    reportSummaryFactorLineTemplate: '- {source}: {quantity} {unit} ({label})',
    billPhotoButton: 'Photo of bill',
    billPhotoHint: 'JPG, PNG or PDF (page 1) · max 5 MB',
    billPhotoDropHint: 'Tap or drop a bill here',
    billPhotoDropActive: 'Drop your bill here',
    billPhotoPrivacyNote:
      'Your bill is read once and never saved. Hide account numbers if you wish.',
    billPhotoReading: 'Reading your bill…',
    billPhotoReadingHint:
      'Looking for the fuel type, units used, month, and bill amount.',
    billPhotoNotStoredNote:
      'Your bill is read once and never saved. Hide account numbers if you wish.',
    billPhotoInvalidType:
      'Please pick a JPG, PNG, or PDF file of your electricity or fuel bill.',
    billPhotoTooLarge:
      'That file is over 5 MB. Pick a smaller file or type your bill instead.',
    billPhotoReadFailed:
      'We could not read that bill clearly. Try a clearer photo or type your bill manually.',
    billPhotoLowConfidenceHint:
      'Highlighted boxes need a quick check—please fix any number before confirming.',
    billPhotoFieldType: 'Bill type',
    billPhotoFieldQuantity: 'Amount used',
    billPhotoFieldUnit: 'Unit',
    billPhotoFieldMonth: 'Billing month',
    billPhotoFieldAmount: 'Amount (₹)',
    billPhotoSelectTypePlaceholder: 'Pick bill type',
    billPhotoMonthPlaceholder: 'e.g. Oct 2025',
    billPhotoAmountPlaceholder: 'Optional',
    billPhotoConfirmValidation:
      'Please pick the bill type and enter a valid amount before confirming.',
    billTypes: {
      electricity: 'Electricity from the grid',
      diesel: 'Diesel',
      coal: 'Coal',
      lpg: 'LPG',
    },
    confidenceLabels: {
      high: 'Looks clear',
      medium: 'Check quickly',
      low: 'Please check',
    },
    sampleBillHeading: 'Try a test bill',
    sampleElectricityBillButton: 'Try an electricity bill*',
    sampleDieselInvoiceButton: 'Try a diesel invoice*',
    sampleBillPreviewTitleElectricity: 'Electricity bill preview',
    sampleBillPreviewTitleDiesel: 'Diesel invoice preview',
    sampleBillPreviewNote:
      'Made in your browser so you can test bill reading right now.',
    sampleBillDownloadButton: 'Download image',
    sampleBillUseNowButton: 'Use this bill now',
    sampleBillClosePreview: 'Close preview',
    marketplaceHeading: 'Green Marketplace*',
    marketplaceSubtitle:
      'Find clean-energy helpers, pledge trees, and track your Green Points.',
    marketplaceDemoBanner:
      '* Vendors, tree pledges and Green Points are for illustration. They are not real businesses, carbon credits or money.',
    marketplaceVendorCategories: {
      solar_installer: 'Solar installer',
      efficient_boilers: 'Energy-efficient boilers',
      fuel_supplier: 'Biomass/PNG fuel supplier',
      energy_auditor: 'Energy auditor',
      waste_heat_recovery: 'Waste-heat recovery',
      tree_partner: 'Tree-planting partner',
    },
    marketplaceFilterAllCategories: 'All categories',
    marketplaceFilterAllLabel: 'All',
    marketplaceCategoryCountTemplate: '{label} ({count})',
    marketplaceFilterAllCities: 'All cities',
    marketplaceFilterCategoryLabel: 'Category',
    marketplaceFilterCityLabel: 'City',
    marketplaceSearchLabel: 'Search vendors',
    marketplaceSearchPlaceholder: 'Search by name, city, or service…',
    marketplaceNoVendorsMatch:
      'No vendors match this filter. Try clearing the search or picking all cities.',
    marketplaceRecommendedHeading: 'Matched to your plan',
    marketplaceRecommendedSubtitle:
      'Vendors whose work matches the steps in your plan.',
    marketplaceMatchesPlanTemplate: 'Matches your step: {title}',
    marketplaceMatchesTreesLabel: 'Matches your tree pledge',
    marketplaceGreenPromiseLabel: 'Our promise',
    marketplaceCertificationsLabel: 'Certifications',
    marketplaceSelfDeclaredTag: 'Self-declared',
    marketplaceNewUnverifiedTag: 'New',
    marketplaceNoCertificationsListed: 'None listed',
    marketplaceRequestQuoteButton: 'Get a quote',
    marketplaceAreYouVendorButton: 'Are you a vendor?',
    marketplaceQuoteModalTitleTemplate: 'Get a quote — {name}',
    marketplaceQuoteDemoNote:
      'Saved only on your device. Nothing is sent over the internet.',
    marketplaceQuoteNameLabel: 'Your name',
    marketplaceQuoteFactoryLabel: 'Factory name',
    marketplaceQuoteContactLabel: 'Phone or email',
    marketplaceQuoteMessageLabel: 'Message',
    marketplaceQuotePrefillWithPlanTemplate:
      'Hello, we are planning "{title}" (about {kg} kg CO₂ avoided each month) and would like a quote and energy audit details.',
    marketplaceQuotePrefillGenericTemplate:
      'Hello, we would like a quote and site-visit details for {label}.',
    marketplaceQuoteSubmitButton: 'Save quote request',
    marketplaceQuoteCancelButton: 'Cancel',
    marketplaceQuoteSavedToast: 'Request saved',
    marketplaceQuoteValidationError:
      'Please enter your name, factory name, phone or email, and a short message.',
    marketplaceMyRequestsHeading: 'My quote requests',
    marketplaceMyRequestsEmpty:
      'No quote requests saved yet. Tap "Get a quote" on any vendor above.',
    marketplaceVendorModalTitle: 'Add your business listing',
    marketplaceVendorModalNote:
      'Saved only on your device. Plain text only.',
    marketplaceVendorNameLabel: 'Business name',
    marketplaceVendorCategoryLabel: 'Category',
    marketplaceVendorCityLabel: 'City',
    marketplaceVendorOfferLabel: 'What you offer (one plain line)',
    marketplaceVendorPromiseLabel: 'Our promise',
    marketplaceVendorCertsLabel: 'Certifications (optional)',
    marketplaceVendorCertsPlaceholder: 'e.g. Local license or safety log',
    marketplaceVendorSubmitButton: 'Add listing',
    marketplaceVendorSavedToast: 'Listing added',
    marketplaceVendorValidationError:
      'Please fill in business name, category, city, offer (at least 5 characters), and promise.',
    marketplaceTreesHeading: 'Plant trees*',
    marketplaceTreesSubtitle:
      'Add a tree pledge alongside cutting fuel and electricity use.',
    marketplaceTreesCountLabel: 'Number of trees',
    marketplaceTreesCustomLabel: 'Custom number (1 to 1,000)',
    marketplaceTreesAssumptionLabel: 'Estimated kg CO₂ per tree each year',
    marketplaceTreesAssumptionNote:
      'Varies by tree type and care',
    marketplaceTreesEstimateTemplate:
      'About {kg} kg CO₂ absorbed each year',
    marketplaceTreesPledgeButton: 'Pledge trees',
    marketplaceTreesPledgedToastTemplate:
      'Added {count} trees to My plan.',
    marketplaceTreesDisclaimer:
      'Trees take years to grow and do not replace cutting emissions.',
    marketplaceTreesValidationError:
      'Please type a whole number between 1 and 1,000 trees, and between 1 and 100 kg per tree.',
    marketplaceTreesUnitLabel: 'trees',
    marketplacePointsHeading: 'Green Points*',
    marketplacePointsBalanceUnit: 'pts',
    marketplacePointsNextGoalTemplate: 'Goal: {count} / {max}',
    marketplacePointsDisclaimer:
      '* Green Points are for illustration. They are not carbon credits or money.',
    marketplacePointsHowEarnedHeading: 'How you earned points',
    marketplacePointsEmpty:
      'Add a plan step, upload a bill, pledge trees, or save a quote request to earn Green Points.',
    marketplacePointsRulePlan: '10 pts for each 100 kg CO₂ avoided in a plan step',
    marketplacePointsRuleBill: '50 pts for each bill uploaded',
    marketplacePointsRuleTrees: '20 pts for each tree pledge',
    marketplacePointsRuleQuote: '100 pts for each quote request saved',
    marketplacePointsEarnedPlanTemplate: '{title} ({kg} kg CO₂ avoided)',
    marketplacePointsEarnedBillsTemplate: 'Bills uploaded ({count})',
    marketplacePointsEarnedTreesTemplate: 'Tree pledges ({count})',
    marketplacePointsEarnedQuotesTemplate: 'Quote requests saved ({count})',
    myPlanEverythingHeading: 'Everything in one place',
    myPlanTreesPledgedLabel: 'Trees pledged',
    myPlanTreeBatchLineTemplate:
      '{count} trees · about {kg} kg CO₂/yr ({quantity} kg/tree/yr)',
    myPlanRemoveTreePledgeAria: 'Remove tree pledge',
    myPlanQuoteRequestsLabel: 'Quote requests',
    myPlanGreenPointsLabel: 'Green Points',
    myPlanDownloadCsvButton: 'Download plan (CSV)',
    myPlanOpenMarketplaceButton: 'Browse Marketplace',
    csvSectionHeader: 'Section',
    csvItemHeader: 'Item',
    csvEmissionsHeader: 'Carbon / Count',
    csvSavingsHeader: 'Monthly Savings (INR)',
    csvNotesHeader: 'Notes',
    csvSummarySection: 'Summary',
    csvPlanSection: 'My plan step',
    csvTreesSection: 'Tree pledge*',
    csvQuotesSection: 'Quote request*',
    mission: {
      screenTitle: 'Mission',
      screenSubtitle:
        'Speak, type, or add a bill photo. Your agent team checks, calculates, and builds a full plan step by step.',
      inputPlaceholder:
        'e.g. November 2026: 18 tonnes coal and 9,000 kWh electricity',
      talkButton: 'Talk',
      stopTalkButton: 'Stop',
      photoButton: 'Photo of bill',
      runButton: 'Start mission',
      newMissionButton: 'New mission',
      detailsButton: 'Details',
      closeDetailsLabel: 'Close details',
      demoChipsLabel: 'Or try a factory example*',
      photoAttachedTemplate: 'Bill ready: {name}',
      removePhotoButton: 'Remove',
      sampleBillsToggle: 'Try a test bill',
      agentTeamHeading: 'Agent team',
      statusWaiting: 'Waiting',
      statusWorking: 'Working',
      statusDone: 'Done',
      statusNeedsYou: 'Needs you',
      howThisAgentWorksLabel: 'How this agent works:',
      technicalDetailsLabel: 'Technical details:',
      offlineCheckMessage: 'Offline mode, please check the numbers',
      calculatorNoAiBadge: 'No AI, fixed factors',
      agents: {
        listener: {
          name: 'Listener',
          job: 'Reads your fuel, electricity, and month.',
          howItWorks:
            'Uses Gemini to read your speech or message, and our fixed rules to clean up units.',
        },
        bill_reader: {
          name: 'Bill Reader',
          job: 'Reads numbers and amount from your bill photo.',
          howItWorks:
            'Uses Gemini to read your bill photo once. Your bill is never saved.',
        },
        auditor: {
          name: 'Auditor',
          job: 'Checks your numbers and asks if anything looks unclear.',
          howItWorks:
            'Fixed rules only, no AI. Pauses so you can check and fix any unclear number.',
        },
        calculator: {
          name: 'Calculator',
          job: 'Calculates your monthly carbon total.',
          howItWorks:
            'Fixed math only, no AI. Uses standard Indian electricity and fuel factors.',
        },
        advisor: {
          name: 'Advisor',
          job: 'Suggests up to 3 ways to cut fuel and power use.',
          howItWorks:
            'Gemini suggests up to 3 ideas. Our fixed math checks them and works out kg and ₹ saved.',
        },
        sourcing: {
          name: 'Sourcing',
          job: 'Finds local helpers for your chosen cuts*.',
          howItWorks:
            'Fixed rules only, no AI. Matches each cut to the right kind of helper.',
        },
        reporter: {
          name: 'Reporter',
          job: 'Prepares your downloadable plan and buyer report.',
          howItWorks:
            'Fixed rules only, no AI. Puts your numbers and savings into ready-to-share files.',
        },
      },
      listenerDemoSummaryTemplate:
        'Loaded example for {name} ({count} sources).',
      listenerFoundSummaryTemplate: 'Found {count} items: {items}.',
      listenerPhotoOnlySummary:
        'Reading your bill photo now.',
      listenerNoEntriesSummary:
        'We did not catch clear fuel or electricity numbers yet — try tapping an example below or enter them in the form.',
      billReaderSummaryTemplate: 'Read {items} ({label}).',
      billReaderFailedSummary:
        'Could not read the bill clearly — please enter the number below.',
      billReaderAmountTemplate: 'Bill amount: ₹{amount}',
      auditorPassedTemplate: 'Checked {count} items · {label}.',
      auditorConfirmButton: 'Confirm and continue',
      auditorAddRowButton: 'Add another fuel',
      auditorEditInputsButton: 'Edit numbers',
      auditorMonthLabel: 'Billing month',
      auditorYearLabel: 'Year',
      auditorValidationError:
        'Please enter a number bigger than 0 for at least one fuel or electricity row.',
      auditorIssues: {
        no_entries:
          'We did not catch clear fuel or electricity numbers yet. Try an example below or fill in a row.',
        invalid_quantity: 'Please check the highlighted number.',
        odd_value: 'One number looks very high for one month — please check it.',
        unit_mismatch: 'Please check the unit for this fuel.',
        missing_month: 'Please pick the billing month.',
        low_confidence_bill: 'Some numbers on the bill were hard to read — please check them.',
        bill_confirm: 'Please check the numbers read from the bill and confirm.',
        voice_confirm: 'Check what we heard below and fix any mistake before we calculate.',
        listener_missing: 'A detail was unclear — please check below.',
        offline_check: 'Offline mode, please check the numbers.',
      },
      voiceNothingHeard:
        'We did not hear anything. Please try again, or tap an example.',
      voiceTranscriptLabel:
        'What we heard (you can fix any mistake before calculating)',
      voiceReReadButton: 'Update from edited text',
      listenerTranscriptTemplate: 'Heard: “{label}”',
      calculatorSummaryTemplate: '{tonnes} tonnes CO₂* ({kg} kg CO₂)',
      advisorSummaryTemplate:
        'Suggested {count} ways to save about {kg} kg CO₂*/month.',
      advisorNoCutsSummary: 'No automatic suggestions yet — you can add your own below.',
      advisorCutSavingsTemplate: '-{percent}% · {kg} kg CO₂* · ₹{amount}/mo*',
      sourcingSummaryTemplate:
        'Found {count} matching helpers* for your plan.',
      sourcingNoMatchSummary: 'No matching helpers* yet.',
      sourcingRequestQuoteButton: 'Request quote',
      sourcingRequestedLabel: 'Request saved',
      sourcingMatchesCutTemplate: 'For: {title}',
      reporterSummary:
        'Your plan and buyer report are ready to download.',
      reporterDownloadCsv: 'Download plan (CSV)',
      reporterDownloadJson: 'Download data',
      reporterViewReport: 'View Buyer report',
      summaryTotalCarbonLabel: 'Total carbon*',
      summaryTotalSavingsLabel: 'Monthly savings*',
      summaryAgentsRunLabel: 'Agents run',
      summaryTotalTimeLabel: 'Total time',
      summaryAgentsCountTemplate: '{count} agents',
      summarySavingsTemplate: '₹{amount}* · {kg} kg CO₂*',
      detailsDrawerTitle: 'More tools',
      detailsTabResults: 'Results',
      detailsTabPlanner: 'Planner',
      detailsTabMarketplace: 'Marketplace',
      detailsTabReport: 'Buyer report',
      detailsTabManual: 'Manual entry',
      moreButton: 'More',
      stepBarLabel: 'Progress steps',
      step1Label: 'Tell us',
      step2Label: 'Our agents work',
      step3Label: 'Your plan',
      step1Heading: 'Tell us your fuel and electricity use',
      step1GoButton: 'Go',
      whatCanISayBadge: 'What can I say?',
      trySayingHeading: 'Try saying',
      speakThisHint: 'Speak this',
      listeningSayLikeHeading: 'Say something like:',
      exampleLangLabels: {
        hinglish: 'Hinglish',
        hindi: 'Hindi',
        english: 'English',
      },
      noNumbersTryExamplesHeading: 'Try tapping one of these examples:',
      step2Heading: 'Our agents are working',
      step2TapToExpandHint: 'Tap any row to see details.',
      step2ViewPlanButton: 'See your plan',
      step3TotalHeading: 'Your monthly carbon*',
      step3TonnesKgTemplate: '{kg} kg CO₂* per month',
      step3WhatIfHeading: 'What if?',
      step3WhatIfSubtitle:
        'Move a slider or turn actions on and off to see your new total right away.',
      step3ReduceByTemplate: 'Reduce by {percent}%',
      step3ActionOnLabel: 'On',
      step3ActionOffLabel: 'Off',
      step3RowKgSavedTemplate: '{kg} kg CO₂ saved*',
      step3RowRupeesSavedTemplate: '₹{amount} saved/month*',
      step3PriceSectionLabel: 'Your price (optional, to see ₹ saved)',
      step3PricePlaceholder: 'Price',
      step3PricePerUnitTemplate: '{source} (₹/{unit})',
      step3BeforeLabel: 'Before',
      step3AfterLabel: 'After',
      step3PercentDropTemplate: '{percent}% lower*',
      step3NoDropYet: 'Turn on an action or move a slider to see savings.',
      step3TotalKgSavedTemplate: '{kg} kg CO₂ saved/month*',
      step3TotalRupeesSavedTemplate: '₹{amount} saved/month*',
      step3AddOwnHeading: 'Add your own "What if?" action',
      step3AddOwnButton: 'Add your own action',
      step3AddOwnSourceLabel: 'Fuel or electricity',
      step3AddOwnPercentLabel: 'Reduce by',
      step3AddOwnNameLabel: 'Action name',
      step3AddOwnNamePlaceholder: 'e.g. Turn off idle machines at lunch',
      step3AddOwnSubmit: 'Add to plan',
      step3AddOwnNameError: 'Please type a short name for your action.',
      step3RemoveActionLabel: 'Remove action',
      step3GeminiNote: 'Gemini suggests. You decide. Savings are estimates*',
      step3SavePlanButton: 'Save my plan',
      step3PlanSavedToast: 'Plan saved on this device.',
      step3DownloadCsvButton: 'Download plan (CSV)',
      step3FindVendorsButton: 'Find vendors',
      step3StartAgainButton: 'Start over',
      step3SavedPlanNotice: 'Saved plan loaded from this device.',
      step3YourActionTag: 'Your action',
      step3GeminiTag: 'Suggested',
      sampleSectionHeading: 'No bill handy? Try a sample',
      sampleElecTitle: 'Electricity bill*',
      sampleElecMeta: '9,000 kWh · ₹82,425',
      sampleDieselTitle: 'Diesel invoice*',
      sampleDieselMeta: '650 L · ₹58,500',
      downloadSampleBillLink: 'Download sample bill',
      samplePreviewTitle: 'Sample bill preview',
      samplePreviewUseButton: 'Use this bill',
      downloadSampleCsvLink: 'Download sample CSV',
      uploadCsvJsonButton: 'Upload your CSV or JSON',
      uploadCsvJsonErrorFormat:
        'Could not read that file. Please use CSV or JSON with source, quantity, unit, and month.',
      uploadCsvJsonErrorTooLarge:
        'File is too large. Please choose a CSV or JSON file under 1 MB.',
      uploadCsvJsonErrorNoRows:
        'No valid fuel or electricity rows found in that file.',
      listenerFileSummaryTemplate:
        'Read {count} rows from your file: {items}.',
      sampleBillFootnote:
        '* Sample bills are for trying the app and are not real.',
      step3MyPlanHeading: 'My plan',
      step3MyPlanEmpty:
        'Switch on any action in "What if?" above to add it to your plan.',
      step3MyPlanCombinedTotalLabel: 'Combined monthly savings*',
      step3VendorsHeading: 'Vendors who can help*',
      step3VendorsSubtitle:
        'Matched to the actions you switched on in your plan.',
      step3VendorsEmpty:
        'Switch on an action above to see matching vendors, or browse the full Marketplace.',
      step3VendorsBrowseAllButton: 'See all vendors',
      step3PlantTreesHeading: 'Plant trees*',
      step3PlantTreesNote:
        'Green Points* are a progress score only — they are not carbon credits or money.',
      step3BuyerReportHeading: 'Buyer report',
      step3BuyerReportSubtitle:
        'A clean summary you can download, print, or share with your buyer.',
      step3BuyerReportDownloadButton: 'Download report',
      step3CarbonChartHeading: 'Where your carbon comes from',
      step3DownloadsHeading: 'Download your results',
      step3DownloadResultsCsvButton: 'Download results (CSV)',
      step3DownloadResultsJsonButton: 'Download results (JSON)',
      moreMenuTitle: 'More',
      moreBackToMission: 'Back to Mission',
      moreItemMarketplace: 'Marketplace',
      moreItemMarketplaceDesc:
        'Full list of vendors, filters, and quote requests',
      moreItemMyPlan: 'My plan',
      moreItemMyPlanDesc: 'Saved actions, 30/60/90 checklist, and CSV',
      moreItemTreesPoints: 'Plant trees and Green Points',
      moreItemTreesPointsDesc: 'Pledge trees and track your progress score',
      moreItemBuyerReport: 'Buyer report',
      moreItemBuyerReportDesc: 'Download, copy, or print a summary for buyers',
      moreItemHowCalculated: 'How we calculated',
      moreItemHowCalculatedDesc: 'Standard India emission factors and sources',
      moreItemSampleBills: 'Sample bills and sample CSV',
      moreItemSampleBillsDesc: 'Try or download test bills and a sample CSV',
      moreItemUploadData: 'Upload CSV or JSON',
      moreItemUploadDataDesc: 'Import your monthly fuel and power sheet',
      moreItemLanguage: 'Language',
      moreItemLanguageDesc: 'Switch between English and Hindi',
      moreItemAbout: 'About GreenAwaaz',
      moreItemAboutDesc: 'How it works, privacy, and honest limits',
      moreLanguageHeading: 'Choose your language',
      moreLanguageEnglishDesc:
        'Show all headings, buttons, and reports in English.',
      moreLanguageHindiDesc:
        'Show all headings, buttons, and reports in Hindi.',
      moreUploadColumnsNote:
        'Columns supported: source, quantity, unit, month (max 1 MB). Formula cells starting with =, +, -, or @ are neutralized automatically.',
      moreHowCalcAllFactorsNote:
        'Showing all 6 standard India factors used by GreenAwaaz.',
      moreAboutHeading: 'About GreenAwaaz',
      moreAboutIntro:
        'GreenAwaaz helps small and medium Indian factories understand their monthly fuel and electricity carbon footprint in plain English and Hindi.',
      moreAboutPoint1Title: 'Fixed math, never AI guesswork',
      moreAboutPoint1Body:
        'All carbon numbers and rupee savings are calculated by fixed formulas using published public emission factors. AI only helps read bills, understand voice or text, and suggest ideas.',
      moreAboutPoint2Title: 'Privacy first',
      moreAboutPoint2Body:
        'Bill photos are only read to extract numbers and are never saved. Your saved plans, tree pledges, and quote requests stay only on this device.',
      moreAboutPoint3Title: 'Honest limits',
      moreAboutPoint3Body:
        'Carbon figures are estimates from standard factors — confirm with a certified energy audit before official reporting. Vendors, tree pledges, and Green Points are for illustration only.',
      moreSampleFactoriesHeading: 'Or try a ready-made factory',
      moreTreesPledgedListHeading: 'Your tree pledges',
      step3CreateDetailedReportButton: 'Create detailed report',
      moreItemDetailedReport: 'Detailed report (PDF)',
      moreItemDetailedReportDesc:
        'A4 report with cover, plan, methodology, and PDF download',
      detailedReportFormHeading: 'Create detailed report',
      detailedReportFormSubtitle:
        'Add your business details to generate a clean A4 PDF report for banks, buyers, or schemes.',
      detailedReportPrivacyNote:
        'These details stay only in your browser and go only into your PDF — never sent to AI.',
      detailedReportBusinessNameLabel: 'Business name *',
      detailedReportBusinessNamePlaceholder: 'e.g. Sunrise Dyeing Works Pvt Ltd',
      detailedReportBusinessNameError:
        'Please enter your business name to create the report.',
      detailedReportOwnerNameLabel: 'Owner name (optional)',
      detailedReportOwnerNamePlaceholder: 'e.g. Rajesh Patel',
      detailedReportLocationLabel: 'Location — city, state (optional)',
      detailedReportLocationPlaceholder: 'e.g. Surat, Gujarat',
      detailedReportIndustryLabel: 'Industry (optional)',
      detailedReportIndustryPlaceholder: 'e.g. Textile dyeing, Foundry, Bakery',
      detailedReportUdyamLabel: 'Udyam number (optional)',
      detailedReportUdyamPlaceholder: 'e.g. UDYAM-GJ-22-0012345',
      detailedReportPeriodLabel: 'Reporting month or period',
      detailedReportPeriodPlaceholder: 'e.g. November 2026',
      detailedReportPreparedForLabel: 'Prepared for',
      detailedReportPreparedForBank: 'Bank or lender',
      detailedReportPreparedForGov: 'Government scheme',
      detailedReportPreparedForBuyer: 'Buyer',
      detailedReportPreparedForOther: 'Other',
      detailedReportGenerateButton: 'Preview detailed report',
      detailedReportEditDetailsButton: 'Edit details',
      detailedReportDownloadPdfButton: 'Download PDF',
      detailedReportGeneratingPdfButton: 'Creating PDF...',
      detailedReportPdfError:
        'Could not create the PDF file right now. You can use the Print button and choose Save as PDF.',
      detailedReportDownloadCsvButton: 'Download CSV',
      detailedReportPrintButton: 'Print',
      detailedReportPreviewBadge: 'A4 Report Preview (matches PDF)',
      detailedReportDemoBanner: 'DEMO DATA',
      detailedReportCoverTitle: 'GreenAwaaz Carbon and Savings Report',
      detailedReportIdLabel: 'Report ID',
      detailedReportGeneratedDateLabel: 'Generated on',
      detailedReportSummaryHeading: 'Executive summary',
      detailedReportTotalEmissionsLabel: 'Total emissions (period)',
      detailedReportBiggestSourceLabel: 'Biggest source',
      detailedReportPlannedCutLabel: 'Planned monthly reduction',
      detailedReportRupeesSavedLabel: 'Estimated monthly savings',
      detailedReportEmissionsTableHeading: 'Emissions by source',
      detailedReportColSource: 'Source',
      detailedReportColQty: 'Quantity',
      detailedReportColUnit: 'Unit',
      detailedReportColKgCo2: 'kg CO₂',
      detailedReportColShare: 'Share %',
      detailedReportPlanHeading: 'Reduction plan',
      detailedReportPlanEmpty:
        'No reduction actions are switched on yet. Turn on actions in "What if?" to include your savings plan here.',
      detailedReportColAction: 'Action',
      detailedReportColCut: '% cut',
      detailedReportColKgSaved: 'kg CO₂ saved/mo',
      detailedReportColRupeesSaved: '₹ saved/mo',
      detailedReportColEffort: 'Effort',
      detailedReportEffortLow: 'Low',
      detailedReportEffortMedium: 'Medium',
      detailedReportEffortHigh: 'High',
      detailedReportBeforeAfterHeading: 'Combined before and after',
      detailedReportGreenActionsHeading: 'Green actions and points',
      detailedReportTreesPledgedLabel: 'Trees pledged',
      detailedReportTreesNone: 'No tree pledges added yet.',
      detailedReportGreenPointsLabel: 'Green Points earned',
      detailedReportMethodologyHeading: 'How the figures were calculated',
      detailedReportFormulaNotice:
        "Emissions are calculated by GreenAwaaz's fixed formulas from the owner's own data. Gemini is used to read inputs and suggest actions, not to calculate.",
      detailedReportColFactor: 'Factor',
      detailedReportColFactorSource: 'Published source',
      detailedReportColVersion: 'Version',
      detailedReportBasisHeading: 'Basis and status',
      detailedReportBasisBody:
        'Self-reported figures, not audited by a third party. Green Points are GreenAwaaz programme points and are not carbon credits.',
      detailedReportDeclarationHeading: 'Owner declaration',
      detailedReportDeclarationText:
        'I confirm the figures above come from my business records.',
      detailedReportSignatureLabel: 'Signature',
      detailedReportDateLabel: 'Date',
      detailedReportFooterGenerated: 'Generated with GreenAwaaz',
      detailedReportFooterPageTemplate: 'Page {count} of {max}',
      gpLedgerHeading: 'Green Points ledger',
      gpLedgerColDate: 'Date',
      gpLedgerColAction: 'Action',
      gpLedgerColPoints: 'Points',
      gpLedgerColEvidence: 'Evidence',
      gpEvidenceSelfReported: 'Self-reported',
      gpEvidenceDocumentAdded: 'Document added',
      gpEvidenceThirdParty: 'Third-party verified',
      gpNotAvailableYet: 'Not available yet',
      gpCappedBadge: 'Monthly limit reached (0 pts)',
      gpRulePlanCap: '10 pts per 100 kg CO₂ cut in My plan',
      gpRuleBillCap: '50 pts per confirmed bill (max 5/month)',
      gpRuleTreeCap: '20 pts per tree pledge (max 10/month)',
      gpRuleQuoteCap: '100 pts per quote request (max 5/month)',
      gpActionPlanTemplate: 'Plan step: {title} ({kg} kg CO₂/mo)',
      gpActionBillConfirmed: 'Bill uploaded and confirmed',
      gpActionTreeTemplate: 'Tree pledge ({count} trees)',
      gpActionQuoteTemplate: 'Quote request to {name}',
      gpUsesHeading: 'What your points can be used for',
      gpUsesTodayTitle: 'Today',
      gpUsesTodayBody:
        'A progress score and dated record you can share with buyers, banks, or partners.',
      gpUsesDownloadCsvButton: 'Download ledger (CSV)',
      gpUsesPdfIncludedNote:
        'Also included automatically in your Detailed PDF report.',
      gpUsesPlannedTitle: 'Planned with partners (not available yet)',
      gpUsesPlannedDisclaimer:
        'Planned. Not available yet. No promise of any benefit.',
      gpUsesPlannedItemLoans: 'Lower-rate green loans from partner lenders',
      gpUsesPlannedItemDiscounts: 'Vendor discounts on solar and clean equipment',
      gpUsesPlannedItemPriority: 'Priority quotes from verified energy partners',
      gpTotalRowLabel: 'Total Green Points',
      step3GenerateCertificateButton: 'Generate certificate',
      moreItemCertificate: 'Green Plan Certificate',
      moreItemCertificateDesc:
        'One-page A4 certificate with your planned carbon cut and fingerprint',
      certFormHeading: 'Green Plan Certificate',
      certFormSubtitle:
        'Enter your business details to create a one-page A4 certificate of your planned carbon reduction.',
      certGenerateButton: 'Preview certificate',
      certPreviewBadge: 'One-page A4 Certificate Preview (matches PDF)',
      certTitle: 'Green Plan Certificate',
      certHeadlineTemplate:
        '{name} has planned to reduce its carbon emissions by {kg} kg CO₂ ({percent}%) in {label}',
      certBaselineLabel: 'Baseline emissions',
      certPlannedReductionLabel: 'Planned reduction',
      certMonthlyRupeesLabel: 'Estimated savings / month',
      certActionsHeading: 'Actions in My plan',
      certActionsEmpty:
        'No reduction actions are switched on yet. Turn on actions in "What if?" to list them here.',
      certPointsHeading: 'Green Points & evidence',
      certEvidenceSummaryLabel: 'Evidence breakdown',
      certIdLabel: 'Certificate ID',
      certFingerprintLabel: 'Figures fingerprint',
      certFingerprintNote:
        'Shows the figures were not changed after this certificate was made.',
      certOwnerSignatureLabel: 'Owner signature',
      certBottomDisclaimer:
        "Self-declared plan, calculated by GreenAwaaz from the owner's own data using published factors (CEA, IPCC). Not audited. Not a carbon credit. Not issued by any government body.",
      certCopySummaryButton: 'Copy summary',
      certCopiedToast: 'Summary copied!',
      certMonthLabel: 'Month (optional)',
      certMonthPlaceholder: 'e.g. November 2026',
    },
    serverErrors: {
      INVALID_PAYLOAD:
        'Request body must be a JSON object containing an "entries" list.',
      EMPTY_ENTRIES: 'Please provide at least one energy or fuel entry.',
      TOO_MANY_ENTRIES:
        'Too many entries ({count}). Maximum allowed is {max}.',
      INVALID_ENTRY:
        '{prefix}Each entry must include source, quantity, unit, and basis.',
      UNKNOWN_SOURCE: '{prefix}Unsupported energy source "{source}".',
      UNKNOWN_UNIT: '{prefix}Unsupported unit "{unit}".',
      UNIT_MISMATCH: '{prefix}Expected unit "{unit}" for this source.',
      NON_NUMERIC_QUANTITY: '{prefix}Quantity must be a valid finite number.',
      NEGATIVE_QUANTITY: '{prefix}Quantity cannot be negative.',
      ABSURD_QUANTITY:
        '{prefix}Quantity exceeds the maximum allowed limit of {max}.',
      INVALID_BASIS: '{prefix}Basis must be either "measured" or "estimated".',
      INVALID_LABEL: '{prefix}Note must be {max} characters or fewer.',
      INVALID_JSON_BODY: 'Invalid JSON request body.',
      API_NOT_FOUND: 'API route not found.',
      NETWORK_ERROR:
        'Could not reach the server right now. Check your connection and try again.',
      INTAKE_INVALID_BODY: 'Request body must be a JSON object.',
      INTAKE_INVALID_MODE: 'Input mode must be either text or audio.',
      INTAKE_INVALID_PREVIOUS_ENTRIES: 'Previous entry context is invalid.',
      INTAKE_EMPTY_TEXT:
        'Please enter some text describing your electricity or fuel usage.',
      INTAKE_TEXT_TOO_LONG:
        'Text is too long ({count} characters). Maximum allowed is {max} characters.',
      INTAKE_AUDIO_MISSING: 'Audio recording data is missing.',
      INTAKE_AUDIO_MIME_REQUIRED: 'Audio format information is required.',
      INTAKE_AUDIO_UNSUPPORTED_FORMAT: 'Unsupported audio format.',
      INTAKE_AUDIO_INVALID_BASE64: 'Audio recording could not be read.',
      INTAKE_AUDIO_EMPTY: 'Audio recording is empty.',
      INTAKE_AUDIO_TOO_LARGE:
        'Audio recording exceeds the 2 MB limit. Please record a shorter clip (up to 20 seconds).',
      INTAKE_AUDIO_INVALID_DURATION: 'Audio duration must be greater than zero.',
      INTAKE_AUDIO_TOO_LONG:
        'Audio recording exceeds the 20-second maximum limit.',
      INTAKE_QUOTA_EXCEEDED:
        'Voice helper is busy right now (limit reached). No worries—the manual form is ready and gives the exact same calculation.',
      INTAKE_AI_UNAVAILABLE:
        'Our voice helper is taking a quick break right now. You can enter your bills straight into the manual form instead.',
      INTAKE_EXTRACTION_INVALID_JSON:
        'Could not understand the extracted response format. Please try again or enter your numbers manually.',
      INTAKE_EXTRACTION_INVALID_SHAPE:
        'Extracted response was not structured properly. Please try again or enter your numbers manually.',
      INTAKE_EXTRACTION_TOO_MANY:
        'Too many entries extracted (maximum {max}). Please split into smaller batches.',
      INTAKE_EXTRACTION_INVALID_VALUES:
        'Some extracted numbers or units looked unclear. Please try saying them again or use the manual form.',
      INTAKE_PAYLOAD_TOO_LARGE:
        'Audio or request payload is too large (maximum 2 MB audio). Please record a shorter clip or use the text box.',
      INTAKE_RATE_LIMITED:
        'Too many requests. Please wait {seconds} seconds or use the manual form.',
      BILL_PHOTO_MISSING:
        'No bill file was received. Please upload a JPG, PNG, or PDF bill or enter your bill manually.',
      BILL_PHOTO_UNSUPPORTED_FORMAT:
        'Only JPG, PNG, and PDF bills are supported. Please upload a JPG, PNG, or PDF file.',
      BILL_PHOTO_INVALID_BASE64:
        'We could not read the uploaded bill file. Please try again or enter your bill manually.',
      BILL_PHOTO_TOO_LARGE:
        'The bill file exceeds the 5 MB limit. Please choose a smaller file or enter your bill manually.',
      BILL_PHOTO_UNREADABLE:
        'We could not read your bill clearly from this file. Try a sharper photo or PDF, or enter your bill manually.',
      PLANNER_INVALID_BODY: 'Request body must be a JSON object.',
      PLANNER_SCENARIO_OBJECT: 'Scenario data is incomplete.',
      PLANNER_UNKNOWN_MEASURE: 'Selected measure could not be found.',
      PLANNER_SOLAR_MODE: 'Please choose monthly kWh or system size (kWp).',
      PLANNER_SOLAR_KWH_INVALID:
        'Expected solar units per month (kWh) must be a non-negative number.',
      PLANNER_SOLAR_KWH_MAX:
        'Expected solar units exceed maximum limit ({max}).',
      PLANNER_SOLAR_KWP_INVALID:
        'Solar system size (kWp) must be a non-negative number.',
      PLANNER_SOLAR_KWP_MAX:
        'Solar system size exceeds maximum limit ({max} kWp).',
      PLANNER_SOLAR_YIELD_INVALID:
        'Units per kWp per month must be greater than zero.',
      PLANNER_SOLAR_YIELD_MAX:
        'Units per kWp per month cannot exceed {max}.',
      PLANNER_PRICE_INVALID: '{field} must be a non-negative number.',
      PLANNER_PRICE_MAX: '{field} exceeds the maximum allowed limit ({max}).',
      PLANNER_FUEL_OLD_UNSUPPORTED: 'Selected old fuel source is not supported.',
      PLANNER_FUEL_NEW_UNSUPPORTED: 'Selected new fuel source is not supported.',
      PLANNER_FUEL_SAME: 'Old fuel and new fuel must be different.',
      PLANNER_FUEL_OLD_QTY_INVALID:
        'Old fuel quantity replaced must be a non-negative number.',
      PLANNER_FUEL_OLD_QTY_MAX:
        'Old fuel quantity exceeds maximum limit ({max}).',
      PLANNER_FUEL_NEW_QTY_INVALID:
        'New fuel quantity needed must be a non-negative number.',
      PLANNER_FUEL_NEW_QTY_MAX:
        'New fuel quantity exceeds maximum limit ({max}).',
      PLANNER_PERCENT_SOURCE_UNSUPPORTED:
        'Selected energy source is not supported.',
      PLANNER_PERCENT_INVALID:
        'Assumed percent reduction must be a non-negative number.',
      PLANNER_PERCENT_MAX: 'Assumed percent reduction cannot exceed 100%.',
      PLANNER_SCENARIO_TYPE_UNSUPPORTED: 'Selected scenario type is not supported.',
      PLANNER_SCENARIOS_ARRAY: 'Scenarios list must be valid.',
      PLANNER_SCENARIOS_MAX:
        'Too many scenarios ({count}). Maximum allowed is {max}.',
      PLANNER_EXTRA_MEASURES_ARRAY: 'Checklist measures list must be valid.',
      PLANNER_EXTRA_MEASURES_MAX: 'Too many extra checklist measures.',
      EXPLAIN_INVALID_BODY: 'Request body must be a JSON object.',
      EXPLAIN_INVALID_KIND: 'Explanation type must be measure or scenario.',
      EXPLAIN_INVALID_LANGUAGE: 'Language must be English or Hindi.',
      EXPLAIN_MEASURE_REQUIRED: 'A measure must be selected to explain.',
      EXPLAIN_UNSUPPORTED_SOURCE: 'Selected energy source is not supported.',
      EXPLAIN_INVALID_NUMBER: 'One of the numbers in the explanation request is invalid.',
    },
  },
  hi: {
    appName: 'ग्रीनआवाज़',
    appTitle: 'ग्रीनआवाज़ — MSME कार्बन कैलकुलेटर',
    primaryNavAria: 'मुख्य नेविगेशन',
    navHome: 'होम',
    navTalk: 'बोलें',
    navResults: 'परिणाम',
    navPlanner: 'योजना',
    navMarketplace: 'मार्केटप्लेस',
    langToggleLabel: 'भाषा बदलें',
    heroPromisePrimary: 'बोलकर अपनी फैक्ट्री का कार्बन जानें',
    heroPromiseSecondary:
      'महीने का बिजली और ईंधन उपयोग बोलें या लिखें — मिनटों में साफ़ हिसाब देखें।',
    heroMicButtonLabel: 'बोलने के लिए दबाएँ',
    heroMicButtonSub: 'हिन्दी, अंग्रेज़ी या हिंग्लिश · 20 सेकंड तक',
    heroManualJumpLabel: 'या नीचे बिल खुद दर्ज करें',
    talkHeroTitle: 'महीने का बिजली और ईंधन उपयोग बताएँ',
    talkHeroSubtitle:
      'माइक दबाकर हिन्दी, अंग्रेज़ी या हिंग्लिश में बोलें — या नीचे लिखें। आपकी मंजूरी के बाद ही गणना होगी।',
    micStartLabel: 'बोलने के लिए दबाएँ',
    micStopLabel: 'रोकने के लिए दबाएँ',
    micRecordingHint: 'सुन रहे हैं… बात पूरी होने पर फिर दबाएँ',
    micMaxDurationHint:
      'शुरू करने के लिए दबाएँ, रोकने के लिए फिर दबाएँ · अधिकतम 20 सेकंड',
    micDeniedTitle: 'इस साइट पर माइक बंद है',
    micDeniedBody:
      'कोई बात नहीं! आप ब्राउज़र सेटिंग्स से माइक चालू कर सकते हैं, या नीचे बॉक्स में लिख सकते हैं — दोनों एक जैसा काम करते हैं।',
    micUnsupportedBody:
      'इस फ़ोन या ब्राउज़र में रिकॉर्डिंग उपलब्ध नहीं है। कोई बात नहीं — नीचे बॉक्स में हिन्दी, अंग्रेज़ी या हिंग्लिश में लिखें।',
    micTooLargeError:
      'रिकॉर्डिंग थोड़ी बड़ी (2 MB से ज़्यादा) हो गई। कृपया 20 सेकंड से कम बोलें या नीचे लिखें।',
    textInputLabel: 'हिन्दी, अंग्रेज़ी या दोनों में लिखें',
    textInputPlaceholder:
      'जैसे: इस महीने 650 लीटर डीज़ल और 14500 यूनिट बिजली',
    textExamplesHeading: 'उदाहरण — दबाएँ या बोलकर आज़माएँ:',
    textExample1: 'इस महीने 650 लीटर डीज़ल और 14500 यूनिट बिजली',
    textExample2: 'हमने 18 टन कोयला इस्तेमाल किया',
    sendTextButton: 'संख्याएँ जाँचें',
    extractingButton: 'आपकी बात समझ रहे हैं…',
    extractingFriendlyHint:
      'बस एक पल, हम हर ईंधन और मात्रा को अलग कर रहे हैं।',
    responseTimeLabel: 'समझने का समय:',
    secondsSuffix: 'सेकंड',
    responseTimeTemplate: 'समझने का समय: {seconds} सेकंड',
    understoodHeading: 'मैंने यह समझा:',
    understoodEmpty:
      'अभी कोई बिजली या ईंधन संख्या साफ़ नहीं मिली। कृपया नीचे सवाल का जवाब दें या फिर बोलें।',
    understoodTranscriptLabel: 'सुना गया:',
    convertedUnitTemplate: '{quantity} {unit} से बदला गया',
    spokenUnderstoodTemplate: 'मैंने समझा: {items}।',
    spokenMonthlyTotalTemplate:
      'आपके कारखाने का मासिक कुल CO₂ (कार्बन) उत्सर्जन {tonnes} टन है।',
    confirmCorrectButton: 'सही है',
    confirmEditButton: 'बदलें',
    confirmAddingButton: 'गणना हो रही है…',
    missingHeading: 'थोड़ी और जानकारी चाहिए',
    followUpHeading: 'एक छोटा सवाल',
    followUpReplyHint:
      'माइक या टेक्स्ट से जवाब दें — ऊपर की जानकारी सुरक्षित रहेगी।',
    speakAgainButton: 'दोबारा सुनें',
    stopSpeakingButton: 'आवाज़ रोकें',
    clearSessionButton: 'नई शुरुआत',
    fallbackToManualButton: 'मैनुअल फ़ॉर्म खोलें',
    aiUnavailableFallback:
      'आवाज़ सहायक अभी थोड़ी देर के लिए उपलब्ध नहीं है। आप सीधे मैनुअल फ़ॉर्म में अपने बिल दर्ज कर सकते हैं।',
    quotaExceededFallback:
      'आवाज़ सहायक अभी व्यस्त है (सीमा पूरी हो गई)। चिंता न करें — मैनुअल फ़ॉर्म से वही सटीक गणना तुरंत हो जाएगी।',
    rateLimitedFallback:
      'थोड़ा जल्दी हो गया! कुछ सेकंड रुककर फिर कोशिश करें, या सीधे मैनुअल फ़ॉर्म इस्तेमाल करें।',
    tryAgainPrompt:
      'कुछ संख्याएँ साफ़ नहीं समझ आईं। कृपया एक बार फिर बोलें या मैनुअल फ़ॉर्म में दर्ज करें।',
    technicalDetailsLabel: 'तकनीकी विवरण',
    offlineModeNote: 'ऑफ़लाइन मोड: नीचे दिए गए आँकड़ों की पुष्टि करें',
    offlineVoiceHint:
      'आवाज़ लिखने की सुविधा अभी ऑफ़लाइन है — कृपया नीचे बॉक्स में अपनी संख्याएँ लिखें या मैनुअल फ़ॉर्म खोलें।',
    samplesHeading: 'एक उदाहरण फैक्ट्री आज़माएँ*',
    sampleIllustrativeLabel: 'उदाहरण आँकड़े*',
    loadSampleButton: 'इसे आज़माएँ*',
    loadingSampleButton: 'लोड हो रहा है…',
    manualHeading: 'अपने महीने के बिल दर्ज करें',
    manualSubtitle:
      'महीने का हर बिजली या ईंधन बिल जोड़ें। चुनें कि संख्या बिल या मीटर से है या आपका सबसे अच्छा अंदाज़ा है।',
    rowTitleTemplate: 'प्रविष्टि {row}',
    sourceLabel: 'ईंधन या बिजली',
    sourceWithUnitTemplate: '{source} ({unit})',
    quantityLabel: 'मासिक मात्रा',
    quantityPlaceholder: 'जैसे 12000',
    unitLabel: 'इकाई',
    unitAriaTemplate: 'इकाई: {unit}',
    basisLabel: 'यह संख्या कहाँ से मिली?',
    noteLabel: 'मशीन या बिल टिप्पणी (वैकल्पिक)',
    notePlaceholder: 'जैसे मुख्य बॉयलर, डीजी सेट #1',
    addSourceButton: 'एक और ईंधन जोड़ें',
    maxEntriesNotice: 'अधिकतम 50 प्रविष्टियों की सीमा पूरी हो गई है।',
    removeRowAriaTemplate: 'प्रविष्टि {row} हटाएँ',
    calculateButton: 'मेरा मासिक कार्बन देखें',
    calculatingButton: 'गणना हो रही है…',
    clearFormButton: 'रीसेट',
    entryCountTemplate: '{max} में से {count} प्रविष्टियाँ',
    resultsHeading: 'आपकी मासिक कार्बन रिपोर्ट',
    backToEditButton: 'संख्याएँ बदलें',
    editSampleButton: 'अपने खुद के बिल डालें',
    monthlyTotalLabel: 'इस महीने का कुल CO₂ (कार्बन) उत्सर्जन',
    tonnesCo2eUnit: 'टन CO₂ (कार्बन) उत्सर्जन',
    tonnesExplainer:
      '1 टन = 1,000 kg CO₂ (कार्बन) उत्सर्जन। यह जितना कम हो, हवा के लिए उतना अच्छा और अक्सर पैसे भी बचते हैं।',
    kgCo2eUnit: 'kg CO₂ (कार्बन)',
    carbonTooltipLabel: 'यह क्या है?',
    carbonTooltipBody:
      'CO₂ (कार्बन) उत्सर्जन वे गैसें हैं जो ईंधन जलाने या ग्रिड से बिजली चलाने पर हवा में निकलती हैं।',
    resultsPlainHeadlineTemplate:
      'आपका सबसे बड़ा स्रोत {source} है: हर महीने लगभग {tonnes} टन कार्बन। यह मोटे तौर पर साल भर चलने वाली {count} कारों के बराबर है।',
    resultsCarComparisonNote:
      'मोटा अंदाज़ा: 1 कार एक साल में लगभग 4.6 टन कार्बन बनाती है।',
    resultsNextStepsHeading: 'अब मुझे आगे क्या करना चाहिए?',
    resultsNextStep1Title: '1. अपनी संख्याएँ जाँचें',
    resultsNextStep1Body: 'महीने के किसी भी ईंधन या बिजली बिल को सुधारें या जोड़ें।',
    resultsNextStep2Title: '2. कार्बन घटाने के तरीके देखें',
    resultsNextStep2Body: 'सोलर, साफ़ ईंधन या छोटी बचत को अपनी योजना में आज़माएँ।',
    resultsNextStep3Title: '3. वेंडर से कोटेशन माँगें',
    resultsNextStep3Body: 'अपनी योजना से मेल खाने वाले स्वच्छ-ऊर्जा वेंडर देखें।',
    illustrationFootnote:
      '* वेंडर, पेड़ लगाने का संकल्प और ग्रीन पॉइंट्स केवल दिखाने के लिए हैं। ये असली व्यवसाय, कार्बन क्रेडिट या पैसे नहीं हैं।',
    estimateFootnote:
      '* ये संख्याएँ मानक कारकों से बने अनुमान हैं। एम्बर * का मतलब है कि हम उस कारक की अभी जाँच कर रहे हैं। ऊर्जा ऑडिट से पुष्टि करें।',
    talkFootnote:
      '* नमूना बिल केवल जाँच के लिए बनाए गए उदाहरण हैं। आपका अपना बिल केवल एक बार पढ़ा जाता है और कभी सहेजा नहीं जाता।',
    exampleFactoriesFootnote:
      '* उदाहरण फैक्ट्री केवल दिखाने के लिए हैं, असली फैक्ट्री नहीं।',
    biggestSourceTemplate: 'सबसे बड़ा स्रोत: {source} ({percent}%)',
    donutChartHeading: 'आपका कार्बन कहाँ से आ रहा है',
    donutChartSubtitle: 'मासिक कुल टन CO₂ (कार्बन) उत्सर्जन में',
    donutChartShortUnit: 'टन CO₂',
    donutChartAriaTemplate: 'हर स्रोत का हिस्सा: {summary}',
    barChartAriaTemplate:
      '{source}: कुल का {percent}%, {tonnes} टन CO₂ (कार्बन)',
    entriesCountLabel: 'प्रविष्टियाँ',
    sourcesCountLabel: 'स्रोत',
    reviewBadgeText: 'अनुमान: हम अभी इस संख्या की जाँच कर रहे हैं',
    reviewBannerExplain:
      'यहाँ एक या अधिक ईंधन के लिए शुरुआती अनुमान इस्तेमाल हुआ है जिसकी हम अभी जाँच कर रहे हैं। इसे मोटा अंदाज़ा मानें।',
    verifiedStatusLabel: 'जाँचा हुआ कारक',
    sampleBannerTitle: 'उदाहरण फैक्ट्री*',
    sampleBannerHeadingTemplate: '{name}*',
    sampleBannerSubtitle:
      'ये उदाहरण संख्याएँ हैं ताकि आप ग्रीनआवाज़ को आसानी से समझ सकें। अपने खुद के बिल डालने के लिए बटन दबाएँ।',
    rankedBreakdownHeading: 'ईंधन और बिजली के हिसाब से (सबसे बड़ा पहले)',
    rankedBreakdownSubtitle:
      'देखें कि आपके महीने के कार्बन का बड़ा हिस्सा कहाँ से आ रहा है।',
    rankLabel: 'क्रम',
    shareOfTotalLabel: 'कुल का',
    howCalculatedHeading: 'हमने यह गणित कैसे किया',
    howCalculatedSubtitle:
      'सीधा और साफ़ गणित — ऊपर इस्तेमाल हुआ हर कारक और स्रोत।',
    formulaLabel: 'आसान सूत्र',
    formulaText: 'kg CO₂ (कार्बन) = मात्रा × कारक · टन = kg ÷ 1,000',
    factorColumnLabel: 'कारक',
    sourceCitationColumnLabel: 'स्रोत और संस्करण',
    statusColumnLabel: 'स्थिति',
    versionPrefix: 'संस्करण:',
    honestLimitsHeading: 'जानने योग्य बात',
    honestLimitsBody:
      'ये आँकड़े मानक कारकों से बने मोटे अनुमान हैं, आधिकारिक ऑडिट नहीं। असली आँकड़े ईंधन और मशीनों के हिसाब से बदल सकते हैं। बड़े खर्च से पहले ऊर्जा ऑडिट से पुष्टि करें।',
    emptyResultsTitle: 'अभी कोई जानकारी नहीं',
    emptyResultsBody:
      'अपने महीने के ईंधन और बिजली की जानकारी बताकर शुरू करें।',
    goToCalculatorButton: 'खुद बिल दर्ज करें',
    goToTalkButton: 'अपने बिल बताएँ',
    networkErrorFallback:
      'अभी सर्वर से संपर्क नहीं हो सका। इंटरनेट जाँचें और फिर कोशिश करें।',
    zeroTotalNotice:
      'सभी मात्राएँ शून्य हैं, इसलिए इस महीने का कुल 0 टन CO₂ (कार्बन) उत्सर्जन है।',
    sources: {
      grid_electricity: 'ग्रिड से बिजली',
      diesel: 'डीज़ल',
      petrol: 'पेट्रोल',
      lpg: 'एलपीजी (LPG)',
      coal: 'कोयला',
      piped_natural_gas: 'पाइप्ड गैस (PNG)',
    },
    units: {
      kWh: 'kWh (यूनिट)',
      litres: 'लीटर',
      kg: 'kg (किग्रा)',
      SCM: 'SCM',
    },
    convertedUnits: {
      kWh: 'kWh',
      MWh: 'MWh',
      units: 'यूनिट',
      litres: 'लीटर',
      kilolitres: 'किलोलीटर',
      millilitres: 'मिलीलीटर',
      kg: 'kg',
      tonnes: 'टन',
      quintals: 'क्विंटल',
      grams: 'ग्राम',
      SCM: 'SCM',
    },
    factorUnits: {
      grid_electricity: 'kg CO₂ प्रति kWh',
      diesel: 'kg CO₂ प्रति लीटर',
      petrol: 'kg CO₂ प्रति लीटर',
      lpg: 'kg CO₂ प्रति kg',
      coal: 'kg CO₂ प्रति kg',
      piped_natural_gas: 'kg CO₂ प्रति SCM',
    },
    factorVersionText: {
      grid_electricity: 'CEA v20.0 (वित्त वर्ष 2023-24)',
      diesel: 'India GHG Program / IPCC 2006 मानक',
      petrol: 'India GHG Program / IPCC 2006 मानक',
      lpg: 'IPCC 2006 डिफ़ॉल्ट',
      coal: 'IPCC 2006 डिफ़ॉल्ट (अनुमानित)',
      piped_natural_gas: 'IPCC 2006 डिफ़ॉल्ट (अनुमानित)',
    },
    basis: {
      measured: 'मापा गया',
      estimated: 'अनुमानित',
    },
    basisHelp: {
      measured: 'बिल या मीटर से',
      estimated: 'आपका सबसे अच्छा अंदाज़ा',
    },
    basisSummary: {
      measured: 'बिल या मीटर से',
      estimated: 'आपका सबसे अच्छा अंदाज़ा',
      mixed: 'बिल और अंदाज़ा दोनों',
    },
    sampleMeta: {
      textile_dyeing: {
        name: 'कपड़ा रंगाई इकाई',
        summary: 'कोयला बॉयलर, ग्रिड से बिजली और बैकअप डीज़ल जनरेटर।',
        mix: 'कोयला 18,000 kg · बिजली 14,500 kWh · डीज़ल 650 लीटर',
      },
      small_foundry: {
        name: 'छोटी फाउंड्री (ढलाई)',
        summary: 'इलेक्ट्रिक भट्ठी, एलपीजी और बैकअप डीज़ल जनरेटर।',
        mix: 'बिजली 32,000 kWh · एलपीजी 850 kg · डीज़ल 420 लीटर',
      },
      packaging_unit: {
        name: 'पैकेजिंग इकाई',
        summary: 'ग्रिड बिजली बॉक्स लाइन, बैकअप जनरेटर और एलपीजी फ़ोर्कलिफ़्ट।',
        mix: 'बिजली 9,200 kWh · डीज़ल 380 लीटर · एलपीजी 240 kg',
      },
      dyeing_unit: {
        name: 'रंगाई इकाई',
        summary: 'कोयला स्टीम बॉयलर और ग्रिड से बिजली।',
        mix: 'कोयला 18,000 kg · ग्रिड 9,000 kWh',
      },
      foundry: {
        name: 'फाउंड्री',
        summary: 'इलेक्ट्रिक भट्ठी और बैकअप डीज़ल जनरेटर।',
        mix: 'ग्रिड 42,000 kWh · डीज़ल 650 लीटर',
      },
      bakery: {
        name: 'बेकरी',
        summary: 'एलपीजी ओवन और मिक्सर के लिए ग्रिड से बिजली।',
        mix: 'LPG 600 kg · ग्रिड 3,500 kWh',
      },
    },
    sampleEntryLabels: {
      'Coal-fired steam boiler': 'कोयला आधारित स्टीम बॉयलर',
      'Dyeing jiggers, pumps & lighting': 'डाइंग जिगर, पंप और लाइटिंग',
      'Backup diesel generator': 'बैकअप डीज़ल जनरेटर',
      'Induction furnace & workshop power': 'इंडक्शन भट्ठी और वर्कशॉप बिजली',
      'Ladle preheating & core baking': 'लैडल प्रीहीटिंग और कोर बेकिंग',
      'Corrugation & die-cutting lines': 'कोरुगेशन और डाई-कटिंग लाइन',
      'LPG warehouse forklift': 'एलपीजी गोदाम फ़ोर्कलिफ़्ट',
      'Bakery ovens & burners': 'बेकरी ओवन और बर्नर',
      'Mixers, chillers & lighting': 'मिक्सर, चिलर और लाइटिंग',
    },
    factorSourceText: {
      grid_electricity:
        'CEA CO2 Baseline Database v20.0, वित्त वर्ष 2023-24, अखिल भारतीय भारित औसत',
      diesel: 'India GHG Program द्वारा उद्धृत IPCC कारक',
      petrol: 'India GHG Program द्वारा उद्धृत IPCC कारक',
      lpg: 'IPCC 2006 मानक डिफ़ॉल्ट कारक',
      coal: 'सामान्य भारतीय थर्मल कोयले के लिए IPCC 2006 डिफ़ॉल्ट कारक, अनुमानित',
      piped_natural_gas: 'IPCC 2006 डिफ़ॉल्ट कारक, अनुमानित',
    },
    advisorHeading: 'सबसे तेज़ और असरदार कदम',
    advisorSubtitle:
      'आपके सबसे बड़े उत्सर्जन स्रोतों के हिसाब से चुने गए व्यावहारिक उपाय — सबसे बड़े हिस्से और सबसे कम मेहनत के क्रम में।',
    advisorTargetsTemplate: 'लक्ष्य: {source} ({percent}%)',
    advisorEffortLabel: 'मेहनत:',
    advisorCostLabel: 'खर्च:',
    advisorLevels: {
      Low: 'कम',
      Medium: 'मध्यम',
      High: 'अधिक',
    },
    advisorAuditNotice: 'निवेश से पहले ऊर्जा ऑडिटर से बात करें',
    advisorTryPlannerButton: 'प्लानर में आज़माएँ',
    advisorAddChecklistButton: '30/60/90 सूची में जोड़ें',
    advisorInChecklistLabel: 'सूची में जोड़ा गया',
    explainSimplyButton: 'आसान भाषा में समझें',
    explainingButton: 'समझा रहे हैं…',
    explainFallbackNote: 'सत्यापित लाइब्रेरी गाइड दिखाया गया',
    explainAriaTemplate: 'आसान भाषा में समझें: {title}',
    openPlannerButton: 'व्हाट-इफ़ प्लानर खोलें',
    plannerHeading: 'कार्बन और बिल घटाने की योजना',
    plannerSubtitle:
      'सोलर, साफ़ ईंधन या छोटी बचत आज़माएँ। हर संख्या मानक कारकों और आपके इनपुट से निकाली जाती है।',
    plannerEmptyTitle: 'अभी कोई जानकारी नहीं',
    plannerEmptyBody:
      'अपने महीने के ईंधन और बिजली की जानकारी बताकर शुरू करें। फिर यहाँ बिजली-ईंधन और कार्बन घटाने के तरीके आज़माएँ।',
    plannerBuilderHeading: 'बचत का उपाय आज़माएँ',
    plannerTabSolar: 'रूफ़टॉप सोलर',
    plannerTabFuelSwitch: 'ईंधन बदलें',
    plannerTabPercent: 'उपयोग घटाएँ (%)',
    solarModeKwh: 'मासिक सोलर यूनिट (kWh)',
    solarModeKwp: 'सिस्टम क्षमता (kWp)',
    solarMonthlyKwhLabel: 'अपेक्षित मासिक सोलर यूनिट (kWh)',
    solarSizeKwpLabel: 'सोलर सिस्टम आकार (kWp)',
    solarYieldLabel: 'प्रति kWp मासिक यूनिट',
    solarYieldHelper:
      'डिफ़ॉल्ट: हर महीने प्रति kWp 120 kWh',
    solarPriceLabel: 'बिजली दर (₹ प्रति kWh, वैकल्पिक)',
    solarPricePlaceholder: 'जैसे 9.5',
    fuelOldSourceLabel: 'पुराना ईंधन जिसे कम करना है',
    fuelOldQtyLabel: 'पुराने ईंधन की मासिक कटौती',
    fuelNewSourceLabel: 'नया साफ़ ईंधन',
    fuelNewQtyLabel: 'नए ईंधन की मासिक ज़रूरत',
    fuelQtyWithUnitTemplate: '{label} ({unit})',
    fuelNewQtyHelper: 'सप्लायर कोटेशन से मिली मासिक मात्रा लिखें',
    fuelOldPriceLabel: 'पुराने ईंधन का दाम (₹ प्रति इकाई, वैकल्पिक)',
    fuelNewPriceLabel: 'नए ईंधन का दाम (₹ प्रति इकाई, वैकल्पिक)',
    percentSourceLabel: 'कौन सा ईंधन या बिजली कम करें',
    percentValueLabel: 'आप कितने प्रतिशत कमी मान रहे हैं (%)',
    percentAssumptionHelper: 'यह आपका अंदाज़ा है; ऊर्जा ऑडिट से पुष्टि करें',
    pricePerUnitLabelTemplate: 'प्रति इकाई आपकी कीमत (₹) — {source} (₹/{unit})',
    priceUnits: {
      kWh: 'kWh',
      litres: 'लीटर',
      kg: 'kg',
      SCM: 'SCM',
    },
    optionalPlaceholder: 'वैकल्पिक',
    moneySavedPerMonthTemplate: 'बचत: ₹{amount} प्रति माह',
    extraCostPerMonthTemplate: 'अतिरिक्त खर्च: ₹{amount} प्रति माह',
    addPriceForSavingsHint: 'रुपये की बचत देखने के लिए अपनी कीमत दर्ज करें',
    priceAssumptionLabel:
      'आपकी लिखी कीमत पर आधारित; ऊर्जा ऑडिट से पुष्टि करें',
    previewScenarioButton: 'बचत देखें',
    previewingButton: 'गणना हो रही है…',
    addToPlanButton: 'मेरी योजना में जोड़ें',
    emissionsAvoidedLabel: 'बचा हुआ कार्बन',
    emissionsIncreaseLabel: 'कार्बन में वृद्धि',
    percentOfCurrentTotalLabel: 'मौजूदा कुल का',
    monthlyMoneySavedLabel: 'अनुमानित मासिक बचत',
    monthlyExtraCostLabel: 'अनुमानित अतिरिक्त मासिक खर्च',
    myPlanHeading: 'मेरी योजना',
    myPlanEmptyBody:
      'अभी योजना में कोई कदम नहीं जुड़ा है। बाईं ओर सोलर, ईंधन बदलाव या प्रतिशत कमी आज़माएँ और "मेरी योजना में जोड़ें" दबाएँ।',
    myPlanTotalHeading: 'मेरी योजना का कुल',
    myPlanTotalEmissionsLabel: 'कुल बचा हुआ कार्बन',
    myPlanTotalSavingsLabel: 'कुल बचत',
    myPlanTotalExtraCostLabel: 'कुल अतिरिक्त खर्च',
    inrPerMonthTemplate: '₹{amount} प्रति माह',
    beforeTotalLabel: 'पहले (अभी)',
    afterTotalLabel: 'मेरी योजना के बाद',
    netChangeLabel: 'बदलाव',
    overlapHeadingTemplate: 'ओवरलैप सूचना: {source}',
    overlapCappedText:
      'एक से अधिक कदम इसी स्रोत को कम करते हैं, इसलिए कुल कमी को 100% पर सीमित रखा गया है।',
    overlapUncappedText:
      'एक से अधिक कदम इसी स्रोत को कम करते हैं। असली बचत आपस में मिल सकती है, इसलिए ऊर्जा ऑडिट से पुष्टि करें।',
    removeScenarioAriaTemplate: 'कदम हटाएँ: {title}',
    scenarioTitleSolarTemplate: 'रूफ़टॉप सोलर ({kwh} kWh)',
    scenarioTitleFuelSwitchTemplate: 'ईंधन बदलाव: {oldSource} → {newSource}',
    scenarioTitlePercentTemplate: '{source} (-{percent}%)',
    scenarioSummaryTemplate:
      '{source} के आपके अंदाज़े के हिसाब से, यह कदम हर महीने लगभग {kg} kg CO₂ (कार्बन) बदलता है (कुल का {percent}%)।',
    scenarioAuditCaution:
      'बड़े खर्च से पहले प्रमाणित ऊर्जा ऑडिटर से सलाह लें।',
    scenarioConfirmCaution:
      'अपने बिल या ऊर्जा ऑडिट के साथ इन संख्याओं की पुष्टि करें।',
    scenarioNeedsReviewCaution:
      'ध्यान दें: यहाँ इस्तेमाल हुआ कारक शुरुआती अनुमान है जिसकी जाँच जारी है।',
    genericEnergySourceLabel: 'इस ऊर्जा स्रोत',
    checklistHeading: '30 / 60 / 90 दिन की कार्य सूची',
    checklistSubtitle:
      'सबसे आसान से बड़े कदमों के क्रम में। काम पूरा होने पर टिक लगाते जाएँ।',
    checklistEmptyBody:
      'अपनी कार्य सूची बनाने के लिए मेरी योजना में कदम जोड़ें या परिणाम से आसान उपाय चुनें।',
    checklistBucketEmpty: 'इस चरण में अभी कोई कदम नहीं',
    checklist30Title: 'पहले 30 दिन',
    checklist30Sub: 'कम मेहनत वाले तुरंत उपाय',
    checklist60Title: 'अगले 60 दिन',
    checklist60Sub: 'मध्यम मेहनत वाले सुधार',
    checklist90Title: '90 दिन',
    checklist90Sub: 'बड़े निवेश',
    checklistAfterAuditTag: 'ऊर्जा ऑडिट के बाद',
    checklistDoneLabel: 'पूरा हुआ',
    plannerHonestLimitsHeading: 'जानने योग्य बात',
    plannerHonestLimitsBody:
      'योजना के सभी आँकड़े मानक कारकों और आपके अंदाज़ों से बने अनुमान हैं। बड़े खर्च से पहले ऊर्जा ऑडिट से पुष्टि करें।',
    priceFieldNames: {
      electricityPrice: 'बिजली दर',
      oldFuelPrice: 'पुराने ईंधन का दाम',
      newFuelPrice: 'नए ईंधन का दाम',
      unitPrice: 'प्रति इकाई आपकी कीमत',
    },
    rowPrefixTemplate: 'पंक्ति {row}: ',
    scenarioPrefixTemplate: 'कदम {index}: ',
    sampleNotRealLabel: 'उदाहरण फैक्ट्री*',
    howCalculatedTitle: 'हमने गणना कैसे की',
    factorsCountTemplate: '{count} कारक उपयोग किए गए',
    factorStatusVerified: 'जाँचा हुआ',
    factorStatusUnderReview: 'अनुमान: अभी जाँच जारी',
    buyerReportButton: 'खरीदार रिपोर्ट',
    reportHeading: 'मासिक कार्बन खरीदार रिपोर्ट',
    reportBackToResults: 'परिणाम पर वापस जाएँ',
    reportBackToPlanner: 'मेरी योजना पर वापस जाएँ',
    reportPrintButton: 'प्रिंट करें / पीडीएफ सहेजें',
    reportCopyButton: 'सारांश कॉपी करें',
    reportCopiedButton: 'सारांश कॉपी हो गया',
    reportCopyError:
      'अपने-आप कॉपी नहीं हो सका। कृपया टेक्स्ट चुनकर कॉपी करें।',
    reportFactoryNameLabel: 'फैक्ट्री का नाम',
    reportFactoryNamePlaceholder: 'फैक्ट्री का नाम लिखें',
    reportFactoryNameUnset: 'दर्ज नहीं',
    reportMonthLabel: 'माह',
    reportYearLabel: 'वर्ष',
    reportTotalHeading: 'कुल मासिक CO₂ (कार्बन) उत्सर्जन',
    reportTonnesShortUnit: 'टन CO₂ (कार्बन)',
    reportTopSourcesHeading: 'शीर्ष 3 कार्बन स्रोत',
    reportMyPlanHeading: 'मेरी योजना',
    reportMyPlanEmpty: 'अभी मेरी योजना में कोई कदम नहीं जोड़ा गया है।',
    reportEstimatedBannersHeading: 'अनुमानित संख्याओं की जानकारी',
    reportEstimatedInputBannerTemplate:
      'अनुमानित संख्या (आपका अंदाज़ा): {source} ({quantity} {unit}) बिल की जगह अंदाज़े से दर्ज किया गया है।',
    reportEstimatedFactorBannerTemplate:
      'अनुमानित संख्या (जाँच जारी): {source} ({kg} kg CO₂) एक शुरुआती कारक पर आधारित है जिसकी जाँच जारी है।',
    reportEstimatedPlanBannerTemplate:
      'अनुमानित संख्या (मेरी योजना): {title} ({kg} kg CO₂ की बचत) आपके अंदाज़े पर आधारित है; ऊर्जा ऑडिट से पुष्टि करें।',
    reportEstimatedPlanWithSavingsBannerTemplate:
      'अनुमानित संख्या (मेरी योजना): {title} ({kg} kg CO₂ की बचत, ₹{amount} प्रति माह बचत) आपके अंदाज़े और कीमत पर आधारित है; ऊर्जा ऑडिट से पुष्टि करें।',
    reportEstimatedInlineTag: 'अनुमानित',
    reportFooter:
      '* ये संख्याएँ मानक कारकों से बने अनुमान हैं। एम्बर * का मतलब है कि हम उस कारक की अभी जाँच कर रहे हैं। ऊर्जा ऑडिट से पुष्टि करें। ये आँकड़े केवल मार्गदर्शन के लिए हैं, आधिकारिक ऑडिट नहीं।',
    months: {
      '01': 'जनवरी',
      '02': 'फ़रवरी',
      '03': 'मार्च',
      '04': 'अप्रैल',
      '05': 'मई',
      '06': 'जून',
      '07': 'जुलाई',
      '08': 'अगस्त',
      '09': 'सितंबर',
      '10': 'अक्टूबर',
      '11': 'नवंबर',
      '12': 'दिसंबर',
    },
    reportSummaryHeaderTemplate: 'ग्रीनआवाज़ खरीदार रिपोर्ट — {name} ({label})',
    reportSummaryTotalTemplate:
      'कुल मासिक CO₂ (कार्बन) उत्सर्जन: {tonnes} टन ({kg} kg)',
    reportSummarySourceLineTemplate:
      '{row}. {source}: {percent}% ({tonnes} टन, {quantity} {unit})',
    reportSummaryPlanLineTemplate: '- {title}: {kg} kg CO₂ की बचत',
    reportSummaryPlanLineWithSavingsTemplate:
      '- {title}: {kg} kg CO₂ की बचत | बचत: ₹{amount} प्रति माह',
    reportSummaryFactorLineTemplate: '- {source}: {quantity} {unit} ({label})',
    billPhotoButton: 'बिल की फ़ोटो',
    billPhotoHint: 'जेपीजी, पीएनजी या पीडीएफ (पहला पेज) · अधिकतम 5 MB',
    billPhotoDropHint: 'बिल चुनें या यहाँ छोड़ें',
    billPhotoDropActive: 'अपना बिल यहाँ छोड़ें',
    billPhotoPrivacyNote:
      'आपका बिल केवल एक बार पढ़ा जाता है और कभी सहेजा नहीं जाता। आप चाहें तो खाता नंबर छिपा सकते हैं।',
    billPhotoReading: 'आपका बिल पढ़ा जा रहा है…',
    billPhotoReadingHint:
      'ईंधन का प्रकार, मात्रा, महीना और बिल राशि पढ़ी जा रही है।',
    billPhotoNotStoredNote:
      'आपका बिल केवल एक बार पढ़ा जाता है और कभी सहेजा नहीं जाता। आप चाहें तो खाता नंबर छिपा सकते हैं।',
    billPhotoInvalidType:
      'कृपया बिजली या ईंधन बिल की जेपीजी, पीएनजी या पीडीएफ फ़ाइल चुनें।',
    billPhotoTooLarge:
      'यह फ़ाइल 5 MB से बड़ी है। छोटी फ़ाइल चुनें या बिल खुद दर्ज करें।',
    billPhotoReadFailed:
      'यह बिल साफ़ नहीं पढ़ा जा सका। साफ़ फ़ोटो आज़माएँ या बिल खुद दर्ज करें।',
    billPhotoLowConfidenceHint:
      'रंगे हुए बॉक्स को एक बार जाँच लें और पुष्टि करने से पहले सुधार लें।',
    billPhotoFieldType: 'बिल का प्रकार',
    billPhotoFieldQuantity: 'मात्रा',
    billPhotoFieldUnit: 'इकाई',
    billPhotoFieldMonth: 'बिल का महीना',
    billPhotoFieldAmount: 'राशि (₹)',
    billPhotoSelectTypePlaceholder: 'बिल का प्रकार चुनें',
    billPhotoMonthPlaceholder: 'जैसे अक्टूबर 2025',
    billPhotoAmountPlaceholder: 'वैकल्पिक',
    billPhotoConfirmValidation:
      'पुष्टि से पहले बिल का प्रकार चुनें और सही मात्रा लिखें।',
    billTypes: {
      electricity: 'ग्रिड से बिजली',
      diesel: 'डीज़ल',
      coal: 'कोयला',
      lpg: 'एलपीजी (LPG)',
    },
    confidenceLabels: {
      high: 'साफ़ है',
      medium: 'एक बार जाँचें',
      low: 'कृपया जाँचें',
    },
    sampleBillHeading: 'जाँच के लिए बिल आज़माएँ',
    sampleElectricityBillButton: 'बिजली का बिल आज़माएँ*',
    sampleDieselInvoiceButton: 'डीज़ल की रसीद आज़माएँ*',
    sampleBillPreviewTitleElectricity: 'बिजली के बिल का प्रीव्यू',
    sampleBillPreviewTitleDiesel: 'डीज़ल रसीद का प्रीव्यू',
    sampleBillPreviewNote:
      'अभी बिल पढ़कर देखने के लिए यह आपके ब्राउज़र में बनाया गया है।',
    sampleBillDownloadButton: 'फ़ोटो डाउनलोड करें',
    sampleBillUseNowButton: 'इस बिल का अभी उपयोग करें',
    sampleBillClosePreview: 'बंद करें',
    marketplaceHeading: 'ग्रीन मार्केटप्लेस*',
    marketplaceSubtitle:
      'स्वच्छ-ऊर्जा वेंडर देखें, पेड़ लगाने का संकल्प लें और अपने ग्रीन पॉइंट्स देखें।',
    marketplaceDemoBanner:
      '* वेंडर, पेड़ लगाने का संकल्प और ग्रीन पॉइंट्स केवल दिखाने के लिए हैं। ये असली व्यवसाय, कार्बन क्रेडिट या पैसे नहीं हैं।',
    marketplaceVendorCategories: {
      solar_installer: 'सोलर इंस्टॉलर',
      efficient_boilers: 'ऊर्जा-कुशल बॉयलर',
      fuel_supplier: 'बायोमास / PNG ईंधन आपूर्तिकर्ता',
      energy_auditor: 'ऊर्जा ऑडिटर',
      waste_heat_recovery: 'वेस्ट-हीट रिकवरी',
      tree_partner: 'वृक्षारोपण साझेदार',
    },
    marketplaceFilterAllCategories: 'सभी श्रेणियाँ',
    marketplaceFilterAllLabel: 'सभी',
    marketplaceCategoryCountTemplate: '{label} ({count})',
    marketplaceFilterAllCities: 'सभी शहर',
    marketplaceFilterCategoryLabel: 'श्रेणी',
    marketplaceFilterCityLabel: 'शहर',
    marketplaceSearchLabel: 'वेंडर खोजें',
    marketplaceSearchPlaceholder: 'नाम, शहर या सेवा से खोजें…',
    marketplaceNoVendorsMatch:
      'इस फ़िल्टर से कोई वेंडर नहीं मिला। खोज साफ़ करें या सभी शहर चुनें।',
    marketplaceRecommendedHeading: 'आपकी योजना से मेल खाते वेंडर',
    marketplaceRecommendedSubtitle:
      'वे वेंडर जिनका काम आपकी योजना के कदमों से मेल खाता है।',
    marketplaceMatchesPlanTemplate: 'आपके कदम से मेल: {title}',
    marketplaceMatchesTreesLabel: 'आपके पेड़ संकल्प से मेल',
    marketplaceGreenPromiseLabel: 'हमारा वादा',
    marketplaceCertificationsLabel: 'प्रमाणपत्र',
    marketplaceSelfDeclaredTag: 'स्व-घोषित',
    marketplaceNewUnverifiedTag: 'नया',
    marketplaceNoCertificationsListed: 'कोई सूचीबद्ध नहीं',
    marketplaceRequestQuoteButton: 'कोटेशन लें',
    marketplaceAreYouVendorButton: 'क्या आप वेंडर हैं?',
    marketplaceQuoteModalTitleTemplate: 'कोटेशन लें — {name}',
    marketplaceQuoteDemoNote:
      'केवल आपके डिवाइस पर सहेजा जाता है। इंटरनेट पर कुछ नहीं भेजा जाता।',
    marketplaceQuoteNameLabel: 'आपका नाम',
    marketplaceQuoteFactoryLabel: 'फ़ैक्ट्री का नाम',
    marketplaceQuoteContactLabel: 'फ़ोन या ईमेल',
    marketplaceQuoteMessageLabel: 'संदेश',
    marketplaceQuotePrefillWithPlanTemplate:
      'नमस्ते, हम "{title}" (हर महीने लगभग {kg} kg CO₂ बचाव) की योजना बना रहे हैं और कोटेशन व ऑडिट जानकारी चाहते हैं।',
    marketplaceQuotePrefillGenericTemplate:
      'नमस्ते, हमें {label} के लिए कोटेशन और साइट जाँच की जानकारी चाहिए।',
    marketplaceQuoteSubmitButton: 'अनुरोध सहेजें',
    marketplaceQuoteCancelButton: 'रद्द करें',
    marketplaceQuoteSavedToast: 'अनुरोध सहेजा गया',
    marketplaceQuoteValidationError:
      'कृपया अपना नाम, फ़ैक्ट्री का नाम, फ़ोन या ईमेल और एक छोटा संदेश लिखें।',
    marketplaceMyRequestsHeading: 'मेरे कोटेशन अनुरोध',
    marketplaceMyRequestsEmpty:
      'अभी कोई कोटेशन अनुरोध सहेजा नहीं गया है। ऊपर किसी भी वेंडर पर "कोटेशन लें" दबाएँ।',
    marketplaceVendorModalTitle: 'अपना व्यवसाय जोड़ें',
    marketplaceVendorModalNote:
      'केवल आपके डिवाइस पर सहेजा जाएगा। केवल सादा टेक्स्ट लिखें।',
    marketplaceVendorNameLabel: 'व्यवसाय का नाम',
    marketplaceVendorCategoryLabel: 'श्रेणी',
    marketplaceVendorCityLabel: 'शहर',
    marketplaceVendorOfferLabel: 'आप क्या सेवा देते हैं (एक आसान पंक्ति)',
    marketplaceVendorPromiseLabel: 'हमारा वादा',
    marketplaceVendorCertsLabel: 'प्रमाणपत्र (वैकल्पिक)',
    marketplaceVendorCertsPlaceholder: 'जैसे स्थानीय पंजीकरण या सुरक्षा लॉग',
    marketplaceVendorSubmitButton: 'सूची में जोड़ें',
    marketplaceVendorSavedToast: 'सूची में जोड़ा गया',
    marketplaceVendorValidationError:
      'कृपया व्यवसाय का नाम, श्रेणी, शहर, सेवा विवरण (कम से कम 5 अक्षर) और वादा भरें।',
    marketplaceTreesHeading: 'पेड़ लगाएँ*',
    marketplaceTreesSubtitle:
      'ईंधन और बिजली घटाने के साथ-साथ पेड़ लगाने का संकल्प जोड़ें।',
    marketplaceTreesCountLabel: 'पेड़ों की संख्या',
    marketplaceTreesCustomLabel: 'मनचाही संख्या (1 से 1,000)',
    marketplaceTreesAssumptionLabel: 'प्रति पेड़ प्रति वर्ष अनुमानित kg CO₂',
    marketplaceTreesAssumptionNote:
      'पेड़ के प्रकार और देखभाल पर निर्भर करता है',
    marketplaceTreesEstimateTemplate:
      'हर साल लगभग {kg} kg CO₂ सोखेगा',
    marketplaceTreesPledgeButton: 'पेड़ लगाने का संकल्प लें',
    marketplaceTreesPledgedToastTemplate:
      'मेरी योजना में {count} पेड़ जोड़े गए।',
    marketplaceTreesDisclaimer:
      'पेड़ों को बढ़ने में कई साल लगते हैं और वे उत्सर्जन घटाने का विकल्प नहीं हैं।',
    marketplaceTreesValidationError:
      'कृपया 1 से 1,000 के बीच पेड़ों की पूरी संख्या और 1 से 100 kg के बीच अंदाज़ा लिखें।',
    marketplaceTreesUnitLabel: 'पेड़',
    marketplacePointsHeading: 'ग्रीन पॉइंट्स*',
    marketplacePointsBalanceUnit: 'अंक',
    marketplacePointsNextGoalTemplate: 'लक्ष्य: {count} / {max}',
    marketplacePointsDisclaimer:
      '* ग्रीन पॉइंट्स केवल दिखाने के लिए हैं। ये कार्बन क्रेडिट या पैसे नहीं हैं।',
    marketplacePointsHowEarnedHeading: 'आपको अंक कैसे मिले',
    marketplacePointsEmpty:
      'ग्रीन पॉइंट्स देखने के लिए योजना में कदम जोड़ें, बिल अपलोड करें, पेड़ संकल्प लें या कोटेशन अनुरोध सहेजें।',
    marketplacePointsRulePlan: 'योजना के हर कदम में हर 100 kg CO₂ बचाव पर 10 अंक',
    marketplacePointsRuleBill: 'हर बिल अपलोड पर 50 अंक',
    marketplacePointsRuleTrees: 'हर पेड़ संकल्प पर 20 अंक',
    marketplacePointsRuleQuote: 'हर कोटेशन अनुरोध पर 100 अंक',
    marketplacePointsEarnedPlanTemplate: '{title} ({kg} kg CO₂ बचाव)',
    marketplacePointsEarnedBillsTemplate: 'अपलोड किए गए बिल ({count})',
    marketplacePointsEarnedTreesTemplate: 'पेड़ संकल्प ({count})',
    marketplacePointsEarnedQuotesTemplate: 'सहेजे गए कोटेशन अनुरोध ({count})',
    myPlanEverythingHeading: 'सब कुछ एक जगह',
    myPlanTreesPledgedLabel: 'संकल्पित पेड़',
    myPlanTreeBatchLineTemplate:
      '{count} पेड़ · लगभग {kg} kg CO₂/वर्ष ({quantity} kg/पेड़/वर्ष)',
    myPlanRemoveTreePledgeAria: 'पेड़ संकल्प हटाएँ',
    myPlanQuoteRequestsLabel: 'कोटेशन अनुरोध',
    myPlanGreenPointsLabel: 'ग्रीन पॉइंट्स',
    myPlanDownloadCsvButton: 'योजना डाउनलोड करें (सीएसवी)',
    myPlanOpenMarketplaceButton: 'मार्केटप्लेस देखें',
    csvSectionHeader: 'भाग',
    csvItemHeader: 'आइटम',
    csvEmissionsHeader: 'कार्बन / संख्या',
    csvSavingsHeader: 'मासिक बचत (रुपये)',
    csvNotesHeader: 'नोट्स',
    csvSummarySection: 'सारांश',
    csvPlanSection: 'मेरी योजना कदम',
    csvTreesSection: 'पेड़ संकल्प*',
    csvQuotesSection: 'कोटेशन अनुरोध*',
    mission: {
      screenTitle: 'मिशन',
      screenSubtitle:
        'बोलें, लिखें या बिल की फ़ोटो जोड़ें। एजेंट टीम चरण-दर-चरण जांच, गणना और बचत योजना तैयार करेगी।',
      inputPlaceholder:
        'जैसे: नवंबर 2026: 18 टन कोयला और 9,000 यूनिट बिजली',
      talkButton: 'बोलें',
      stopTalkButton: 'रोकें',
      photoButton: 'बिल की फ़ोटो',
      runButton: 'मिशन शुरू करें',
      newMissionButton: 'नया मिशन',
      detailsButton: 'विवरण',
      closeDetailsLabel: 'विवरण बंद करें',
      demoChipsLabel: 'या कोई उदाहरण कारखाना आज़माएं*',
      photoAttachedTemplate: 'बिल तैयार: {name}',
      removePhotoButton: 'हटाएं',
      sampleBillsToggle: 'टेस्ट बिल आज़माएं',
      agentTeamHeading: 'एजेंट टीम',
      statusWaiting: 'प्रतीक्षा में',
      statusWorking: 'काम जारी',
      statusDone: 'पूरा हुआ',
      statusNeedsYou: 'आपकी पुष्टि चाहिए',
      howThisAgentWorksLabel: 'यह एजेंट कैसे काम करता है:',
      technicalDetailsLabel: 'तकनीकी विवरण:',
      offlineCheckMessage: 'ऑफ़लाइन मोड, कृपया संख्याएं जांच लें',
      calculatorNoAiBadge: 'कोई एआई नहीं, तय गुणांक',
      agents: {
        listener: {
          name: 'श्रोता',
          job: 'आपकी बात से ईंधन, बिजली और महीना पढ़ता है।',
          howItWorks:
            'जेमिनी आपकी बात या संदेश पढ़ता है, और हमारे तय नियम इकाइयां सही करते हैं।',
        },
        bill_reader: {
          name: 'बिल रीडर',
          job: 'बिल की फ़ोटो से यूनिट और राशि पढ़ता है।',
          howItWorks:
            'जेमिनी बिल की फ़ोटो सिर्फ़ एक बार पढ़ता है। आपकी फ़ोटो कभी सेव नहीं होती।',
        },
        auditor: {
          name: 'जांचकर्ता',
          job: 'संख्याएं जांचता है और कुछ अस्पष्ट हो तो आपसे पूछता है।',
          howItWorks:
            'सिर्फ़ तय नियम, कोई एआई नहीं। कुछ अस्पष्ट लगे तो आपकी पुष्टि के लिए रुकता है।',
        },
        calculator: {
          name: 'कैलकुलेटर',
          job: 'आपका मासिक कुल कार्बन गिनता है।',
          howItWorks:
            'सिर्फ़ तय गणित, कोई एआई नहीं। भारत के मानक बिजली और ईंधन गुणांकों का उपयोग।',
        },
        advisor: {
          name: 'सलाहकार',
          job: 'ईंधन और बिजली बचाने के अधिकतम 3 उपाय सुझाता है।',
          howItWorks:
            'जेमिनी अधिकतम 3 उपाय सुझाता है। हमारा तय गणित उन्हें जांचकर kg और ₹ बचत गिनता है।',
        },
        sourcing: {
          name: 'सहयोगी खोज',
          job: 'आपके उपायों के लिए सही मददगार* ढूंढता है।',
          howItWorks:
            'सिर्फ़ तय नियम, कोई एआई नहीं। हर उपाय के लिए सही श्रेणी के मददगार जोड़ता है।',
        },
        reporter: {
          name: 'रिपोर्टर',
          job: 'डाउनलोड करने के लिए योजना और रिपोर्ट तैयार करता है।',
          howItWorks:
            'सिर्फ़ तय नियम, कोई एआई नहीं। आपके आंकड़ों से साझा करने लायक फ़ाइल बनाता है।',
        },
      },
      listenerDemoSummaryTemplate:
        '{name} का उदाहरण लोड हुआ ({count} स्रोत)।',
      listenerFoundSummaryTemplate: '{count} जानकारी मिली: {items}।',
      listenerPhotoOnlySummary:
        'अब आपके बिल की फ़ोटो पढ़ी जा रही है।',
      listenerNoEntriesSummary:
        'अभी ईंधन या बिजली की साफ़ संख्या नहीं मिल पाई — नीचे दिया कोई उदाहरण टैप करें या फ़ॉर्म में भरें।',
      billReaderSummaryTemplate: 'बिल से पढ़ा गया: {items} ({label})।',
      billReaderFailedSummary:
        'बिल साफ़ नहीं पढ़ा जा सका — कृपया नीचे संख्या भर दें।',
      billReaderAmountTemplate: 'बिल राशि: ₹{amount}',
      auditorPassedTemplate: '{count} जानकारी जांची गई · {label}।',
      auditorConfirmButton: 'पुष्टि करें और आगे बढ़ें',
      auditorAddRowButton: 'एक और ईंधन जोड़ें',
      auditorEditInputsButton: 'संख्याएं बदलें',
      auditorMonthLabel: 'बिल का महीना',
      auditorYearLabel: 'वर्ष',
      auditorValidationError:
        'कृपया कम से कम एक ईंधन या बिजली के लिए 0 से बड़ी संख्या भरें।',
      auditorIssues: {
        no_entries:
          'अभी ईंधन या बिजली की साफ़ संख्या नहीं मिल पाई। नीचे कोई उदाहरण टैप करें या एक पंक्ति भरें।',
        invalid_quantity: 'कृपया चिह्नित संख्या जांच लें।',
        odd_value: 'एक महीने के लिए यह संख्या बहुत बड़ी लग रही है — कृपया जांच लें।',
        unit_mismatch: 'कृपया इस ईंधन की इकाई जांच लें।',
        missing_month: 'कृपया बिल का महीना चुनें।',
        low_confidence_bill: 'बिल के कुछ अंक अस्पष्ट थे — कृपया जांच लें।',
        bill_confirm: 'कृपया बिल से पढ़ी गई संख्याएं जांच लें और पुष्टि करें।',
        voice_confirm:
          'गणना से पहले नीचे सुना गया टेक्स्ट और संख्याएं जांच लें।',
        listener_missing: 'एक जानकारी अस्पष्ट थी — कृपया नीचे जांच लें।',
        offline_check: 'ऑफ़लाइन मोड, कृपया संख्याएं जांच लें।',
      },
      voiceNothingHeard:
        'हमें कोई आवाज़ नहीं सुनाई दी। कृपया फिर से बोलें, या कोई उदाहरण टैप करें।',
      voiceTranscriptLabel:
        'जो हमने सुना (गणना से पहले आप इसे सुधार सकते हैं)',
      voiceReReadButton: 'सुधारे गए टेक्स्ट से अपडेट करें',
      listenerTranscriptTemplate: 'सुना गया: “{label}”',
      calculatorSummaryTemplate: '{tonnes} टन CO₂* ({kg} kg CO₂)',
      advisorSummaryTemplate:
        '{count} उपाय मिले: लगभग {kg} kg CO₂*/माह बचत।',
      advisorNoCutsSummary: 'अभी कोई सुझाव नहीं मिला — आप नीचे अपना उपाय जोड़ सकते हैं।',
      advisorCutSavingsTemplate: '-{percent}% · {kg} kg CO₂* · ₹{amount}/माह*',
      sourcingSummaryTemplate:
        'आपकी योजना के लिए {count} मददगार* मिले।',
      sourcingNoMatchSummary: 'अभी कोई मददगार* नहीं मिला।',
      sourcingRequestQuoteButton: 'कोटेशन मांगें',
      sourcingRequestedLabel: 'अनुरोध सेव हुआ',
      sourcingMatchesCutTemplate: 'उपाय: {title}',
      reporterSummary:
        'आपकी योजना और खरीदार रिपोर्ट डाउनलोड के लिए तैयार है।',
      reporterDownloadCsv: 'योजना डाउनलोड करें',
      reporterDownloadJson: 'डेटा डाउनलोड करें',
      reporterViewReport: 'खरीदार रिपोर्ट देखें',
      summaryTotalCarbonLabel: 'कुल कार्बन*',
      summaryTotalSavingsLabel: 'मासिक बचत*',
      summaryAgentsRunLabel: 'चले एजेंट',
      summaryTotalTimeLabel: 'कुल समय',
      summaryAgentsCountTemplate: '{count} एजेंट',
      summarySavingsTemplate: '₹{amount}* बचत · {kg} kg CO₂*',
      detailsDrawerTitle: 'अन्य विकल्प',
      detailsTabResults: 'नतीजे',
      detailsTabPlanner: 'योजना',
      detailsTabMarketplace: 'मार्केटप्लेस',
      detailsTabReport: 'खरीदार रिपोर्ट',
      detailsTabManual: 'मैनुअल प्रविष्टि',
      moreButton: 'और देखें',
      stepBarLabel: 'कदम',
      step1Label: 'जानकारी दें',
      step2Label: 'हमारे एजेंट काम करते हैं',
      step3Label: 'आपकी योजना',
      step1Heading: 'अपनी बिजली और ईंधन की खपत बताएं',
      step1GoButton: 'आगे बढ़ें',
      whatCanISayBadge: 'मैं क्या बोल सकता हूँ?',
      trySayingHeading: 'ऐसा कहकर देखें',
      speakThisHint: 'इसे बोलें',
      listeningSayLikeHeading: 'ऐसा कुछ बोलें:',
      exampleLangLabels: {
        hinglish: 'हिंग्लिश',
        hindi: 'हिन्दी',
        english: 'अंग्रेज़ी',
      },
      noNumbersTryExamplesHeading: 'इनमें से कोई उदाहरण टैप करके आज़माएँ:',
      step2Heading: 'हमारे एजेंट काम कर रहे हैं',
      step2TapToExpandHint: 'विवरण देखने के लिए किसी भी पंक्ति पर टैप करें।',
      step2ViewPlanButton: 'अपनी योजना देखें',
      step3TotalHeading: 'आपका मासिक कार्बन*',
      step3TonnesKgTemplate: 'हर महीने {kg} kg CO₂*',
      step3WhatIfHeading: 'क्या होगा अगर?',
      step3WhatIfSubtitle:
        'स्लाइडर हिलाएं या किसी उपाय को चालू/बंद करें और नया कुल तुरंत देखें।',
      step3ReduceByTemplate: '{percent}% कम करें',
      step3ActionOnLabel: 'चालू',
      step3ActionOffLabel: 'बंद',
      step3RowKgSavedTemplate: '{kg} kg CO₂ बचत*',
      step3RowRupeesSavedTemplate: '₹{amount}/माह बचत*',
      step3PriceSectionLabel: 'आपकी दर (वैकल्पिक, ₹ बचत देखने के लिए)',
      step3PricePlaceholder: 'दर',
      step3PricePerUnitTemplate: '{source} (₹/{unit})',
      step3BeforeLabel: 'पहले',
      step3AfterLabel: 'बाद में',
      step3PercentDropTemplate: '{percent}% कम*',
      step3NoDropYet: 'बचत देखने के लिए कोई उपाय चालू करें या स्लाइडर हिलाएं।',
      step3TotalKgSavedTemplate: '{kg} kg CO₂/माह बचत*',
      step3TotalRupeesSavedTemplate: '₹{amount}/माह बचत*',
      step3AddOwnHeading: 'अपना "क्या होगा अगर?" उपाय जोड़ें',
      step3AddOwnButton: 'अपना उपाय जोड़ें',
      step3AddOwnSourceLabel: 'ईंधन या बिजली',
      step3AddOwnPercentLabel: 'कितना कम करें',
      step3AddOwnNameLabel: 'उपाय का नाम',
      step3AddOwnNamePlaceholder: 'जैसे: लंच में खाली मशीनें बंद करना',
      step3AddOwnSubmit: 'योजना में जोड़ें',
      step3AddOwnNameError: 'कृपया अपने उपाय के लिए एक छोटा नाम लिखें।',
      step3RemoveActionLabel: 'उपाय हटाएं',
      step3GeminiNote: 'जेमिनी सुझाव देता है। फैसला आपका है। बचत अनुमानित है*',
      step3SavePlanButton: 'मेरी योजना सेव करें',
      step3PlanSavedToast: 'योजना इस फ़ोन/डिवाइस में सेव हो गई।',
      step3DownloadCsvButton: 'योजना डाउनलोड करें',
      step3FindVendorsButton: 'विक्रेता खोजें',
      step3StartAgainButton: 'फिर से शुरू करें',
      step3SavedPlanNotice: 'इस डिवाइस से सेव की गई योजना लोड की गई।',
      step3YourActionTag: 'आपका उपाय',
      step3GeminiTag: 'सुझाव',
      sampleSectionHeading: 'बिल पास नहीं है? उदाहरण आज़माएं',
      sampleElecTitle: 'बिजली का बिल*',
      sampleElecMeta: '9,000 यूनिट (kWh) · ₹82,425',
      sampleDieselTitle: 'डीज़ल की रसीद*',
      sampleDieselMeta: '650 लीटर · ₹58,500',
      downloadSampleBillLink: 'उदाहरण बिल डाउनलोड करें',
      samplePreviewTitle: 'उदाहरण बिल देखें',
      samplePreviewUseButton: 'इस बिल का उपयोग करें',
      downloadSampleCsvLink: 'उदाहरण सीएसवी डाउनलोड करें',
      uploadCsvJsonButton: 'अपनी सीएसवी या जेसन फ़ाइल अपलोड करें',
      uploadCsvJsonErrorFormat:
        'यह फ़ाइल पढ़ी नहीं जा सकी। कृपया स्रोत, मात्रा, इकाई और महीना वाली सीएसवी या जेसन फ़ाइल चुनें।',
      uploadCsvJsonErrorTooLarge:
        'फ़ाइल बहुत बड़ी है। कृपया 1 MB से छोटी सीएसवी या जेसन फ़ाइल चुनें।',
      uploadCsvJsonErrorNoRows:
        'इस फ़ाइल में ईंधन या बिजली की कोई सही पंक्ति नहीं मिली।',
      listenerFileSummaryTemplate:
        'आपकी फ़ाइल से {count} पंक्तियां मिलीं: {items}।',
      sampleBillFootnote:
        '* नमूना बिल केवल ऐप आज़माने के लिए हैं, ये असली नहीं हैं।',
      step3MyPlanHeading: 'मेरी योजना',
      step3MyPlanEmpty:
        'अपनी योजना में जोड़ने के लिए ऊपर "क्या होगा अगर?" में कोई उपाय चालू करें।',
      step3MyPlanCombinedTotalLabel: 'कुल मासिक बचत*',
      step3VendorsHeading: 'मदद करने वाले विक्रेता*',
      step3VendorsSubtitle:
        'आपकी योजना में चालू किए गए उपायों से मेल खाने वाले विक्रेता।',
      step3VendorsEmpty:
        'मेल खाने वाले विक्रेता देखने के लिए ऊपर कोई उपाय चालू करें, या पूरा मार्केटप्लेस देखें।',
      step3VendorsBrowseAllButton: 'सभी विक्रेता देखें',
      step3PlantTreesHeading: 'पेड़ लगाएं*',
      step3PlantTreesNote:
        'ग्रीन पॉइंट्स* केवल प्रगति का स्कोर हैं — ये कार्बन क्रेडिट या पैसे नहीं हैं।',
      step3BuyerReportHeading: 'खरीदार रिपोर्ट',
      step3BuyerReportSubtitle:
        'एक साफ़ सारांश जिसे आप डाउनलोड, प्रिंट या अपने खरीदार के साथ साझा कर सकते हैं।',
      step3BuyerReportDownloadButton: 'रिपोर्ट डाउनलोड करें',
      step3CarbonChartHeading: 'आपका कार्बन कहां से आता है',
      step3DownloadsHeading: 'अपने नतीजे डाउनलोड करें',
      step3DownloadResultsCsvButton: 'नतीजे डाउनलोड करें (सीएसवी)',
      step3DownloadResultsJsonButton: 'नतीजे डाउनलोड करें (जेसन)',
      moreMenuTitle: 'और विकल्प',
      moreBackToMission: 'मिशन पर वापस जाएं',
      moreItemMarketplace: 'मार्केटप्लेस',
      moreItemMarketplaceDesc: 'सभी विक्रेता, फ़िल्टर और कोटेशन अनुरोध',
      moreItemMyPlan: 'मेरी योजना',
      moreItemMyPlanDesc: 'चुने गए उपाय, 30/60/90 कार्यसूची और सीएसवी',
      moreItemTreesPoints: 'पेड़ लगाएं और ग्रीन पॉइंट्स',
      moreItemTreesPointsDesc: 'पेड़ लगाने का संकल्प लें और अपना स्कोर देखें',
      moreItemBuyerReport: 'खरीदार रिपोर्ट',
      moreItemBuyerReportDesc:
        'खरीदारों के लिए सारांश डाउनलोड, कॉपी या प्रिंट करें',
      moreItemHowCalculated: 'हमने गणना कैसे की',
      moreItemHowCalculatedDesc: 'भारत के मानक उत्सर्जन गुणांक और उनके स्रोत',
      moreItemSampleBills: 'उदाहरण बिल और सीएसवी',
      moreItemSampleBillsDesc: 'उदाहरण बिल आज़माएं या सीएसवी डाउनलोड करें',
      moreItemUploadData: 'सीएसवी या जेसन अपलोड करें',
      moreItemUploadDataDesc: 'अपनी मासिक ईंधन और बिजली की फ़ाइल अपलोड करें',
      moreItemLanguage: 'भाषा',
      moreItemLanguageDesc: 'अंग्रेज़ी और हिन्दी के बीच बदलें',
      moreItemAbout: 'ग्रीनआवाज़ के बारे में',
      moreItemAboutDesc: 'यह कैसे काम करता है, गोपनीयता और सीमाएं',
      moreLanguageHeading: 'अपनी भाषा चुनें',
      moreLanguageEnglishDesc: 'सभी शीर्षक, बटन और रिपोर्ट अंग्रेज़ी में देखें।',
      moreLanguageHindiDesc: 'सभी शीर्षक, बटन और रिपोर्ट हिन्दी में देखें।',
      moreUploadColumnsNote:
        'मान्य कॉलम: स्रोत, मात्रा, इकाई, महीना (अधिकतम 1 MB)। फ़ॉर्मूला वाले सेल अपने-आप सुरक्षित कर दिए जाते हैं।',
      moreHowCalcAllFactorsNote:
        'ग्रीनआवाज़ में उपयोग होने वाले सभी 6 मानक भारतीय गुणांक नीचे दिए गए हैं।',
      moreAboutHeading: 'ग्रीनआवाज़ के बारे में',
      moreAboutIntro:
        'ग्रीनआवाज़ भारत के छोटे और मध्यम कारखानों को सरल हिन्दी और अंग्रेज़ी में अपने मासिक ईंधन और बिजली के कार्बन उत्सर्जन को समझने में मदद करता है।',
      moreAboutPoint1Title: 'तय गणित, एआई का अनुमान नहीं',
      moreAboutPoint1Body:
        'सभी कार्बन संख्याएं और रुपये की बचत सार्वजनिक मानक गुणांकों के तय फ़ॉर्मूलों से निकाली जाती हैं। एआई केवल बिल पढ़ने, आवाज़ या लिखने को समझने और सुझाव देने में मदद करता है।',
      moreAboutPoint2Title: 'गोपनीयता सबसे पहले',
      moreAboutPoint2Body:
        'बिल की फ़ोटो केवल संख्याएं पढ़ने के लिए उपयोग होती है और कभी सेव नहीं की जाती। आपकी योजनाएं, पेड़ के संकल्प और कोटेशन अनुरोध केवल इसी डिवाइस पर रहते हैं।',
      moreAboutPoint3Title: 'ईमानदार सीमाएं',
      moreAboutPoint3Body:
        'कार्बन आंकड़े मानक गुणांकों से बने अनुमान हैं — आधिकारिक रिपोर्ट के लिए प्रमाणित ऊर्जा ऑडिट से पुष्टि करें। विक्रेता, पेड़ के संकल्प और ग्रीन पॉइंट्स केवल उदाहरण के लिए हैं।',
      moreSampleFactoriesHeading: 'या पहले से तैयार कारखाना आज़माएं',
      moreTreesPledgedListHeading: 'आपके पेड़ के संकल्प',
      step3CreateDetailedReportButton: 'विस्तृत रिपोर्ट बनाएं',
      moreItemDetailedReport: 'विस्तृत रिपोर्ट (पीडीएफ)',
      moreItemDetailedReportDesc:
        'कवर, योजना, गणना विधि और पीडीएफ डाउनलोड के साथ पूरी रिपोर्ट',
      detailedReportFormHeading: 'विस्तृत रिपोर्ट बनाएं',
      detailedReportFormSubtitle:
        'बैंक, खरीदार या सरकारी योजना के लिए साफ़ पीडीएफ रिपोर्ट बनाने हेतु अपने व्यवसाय का विवरण भरें।',
      detailedReportPrivacyNote:
        'ये विवरण केवल आपके ब्राउज़र में रहते हैं और केवल आपकी पीडीएफ में जाते हैं — इन्हें कभी एआई को नहीं भेजा जाता।',
      detailedReportBusinessNameLabel: 'व्यवसाय का नाम *',
      detailedReportBusinessNamePlaceholder: 'जैसे: सनराइज़ डाइंग वर्क्स',
      detailedReportBusinessNameError:
        'रिपोर्ट बनाने के लिए कृपया अपने व्यवसाय का नाम दर्ज करें।',
      detailedReportOwnerNameLabel: 'मालिक का नाम (वैकल्पिक)',
      detailedReportOwnerNamePlaceholder: 'जैसे: राजेश पटेल',
      detailedReportLocationLabel: 'स्थान — शहर, राज्य (वैकल्पिक)',
      detailedReportLocationPlaceholder: 'जैसे: सूरत, गुजरात',
      detailedReportIndustryLabel: 'उद्योग (वैकल्पिक)',
      detailedReportIndustryPlaceholder: 'जैसे: कपड़ा रंगाई, फाउंड्री, बेकरी',
      detailedReportUdyamLabel: 'उद्यम संख्या (वैकल्पिक)',
      detailedReportUdyamPlaceholder: 'जैसे: 22-0012345',
      detailedReportPeriodLabel: 'रिपोर्टिंग महीना या अवधि',
      detailedReportPeriodPlaceholder: 'जैसे: नवंबर 2026',
      detailedReportPreparedForLabel: 'किसके लिए तैयार',
      detailedReportPreparedForBank: 'बैंक या ऋणदाता',
      detailedReportPreparedForGov: 'सरकारी योजना',
      detailedReportPreparedForBuyer: 'खरीदार',
      detailedReportPreparedForOther: 'अन्य',
      detailedReportGenerateButton: 'विस्तृत रिपोर्ट देखें',
      detailedReportEditDetailsButton: 'विवरण बदलें',
      detailedReportDownloadPdfButton: 'पीडीएफ डाउनलोड करें',
      detailedReportGeneratingPdfButton: 'पीडीएफ बन रही है...',
      detailedReportPdfError:
        'अभी पीडीएफ फ़ाइल नहीं बन सकी। आप प्रिंट बटन दबाकर पीडीएफ के रूप में सेव कर सकते हैं।',
      detailedReportDownloadCsvButton: 'सीएसवी डाउनलोड करें',
      detailedReportPrintButton: 'प्रिंट करें',
      detailedReportPreviewBadge: 'रिपोर्ट पूर्वावलोकन (पीडीएफ के समान)',
      detailedReportDemoBanner: 'डेमो डेटा',
      detailedReportCoverTitle: 'ग्रीनआवाज़ कार्बन और बचत रिपोर्ट',
      detailedReportIdLabel: 'रिपोर्ट क्रमांक',
      detailedReportGeneratedDateLabel: 'तैयार करने की तिथि',
      detailedReportSummaryHeading: 'मुख्य सारांश',
      detailedReportTotalEmissionsLabel: 'कुल उत्सर्जन (अवधि)',
      detailedReportBiggestSourceLabel: 'सबसे बड़ा स्रोत',
      detailedReportPlannedCutLabel: 'योजनाबद्ध मासिक कटौती',
      detailedReportRupeesSavedLabel: 'अनुमानित मासिक बचत',
      detailedReportEmissionsTableHeading: 'स्रोत के अनुसार उत्सर्जन',
      detailedReportColSource: 'स्रोत',
      detailedReportColQty: 'मात्रा',
      detailedReportColUnit: 'इकाई',
      detailedReportColKgCo2: 'किग्रा CO₂',
      detailedReportColShare: 'हिस्सा %',
      detailedReportPlanHeading: 'कटौती की योजना',
      detailedReportPlanEmpty:
        'अभी कोई कटौती उपाय चालू नहीं है। अपनी बचत योजना शामिल करने के लिए "क्या होगा अगर?" में उपाय चालू करें।',
      detailedReportColAction: 'उपाय',
      detailedReportColCut: '% कटौती',
      detailedReportColKgSaved: 'kg CO₂ बचत/माह',
      detailedReportColRupeesSaved: '₹ बचत/माह',
      detailedReportColEffort: 'प्रयास स्तर',
      detailedReportEffortLow: 'कम',
      detailedReportEffortMedium: 'मध्यम',
      detailedReportEffortHigh: 'अधिक',
      detailedReportBeforeAfterHeading: 'कुल पहले और बाद में',
      detailedReportGreenActionsHeading: 'हरित पहल और पॉइंट्स',
      detailedReportTreesPledgedLabel: 'पेड़ लगाने का संकल्प',
      detailedReportTreesNone: 'अभी कोई पेड़ संकल्प नहीं जोड़ा गया है।',
      detailedReportGreenPointsLabel: 'अर्जित ग्रीन पॉइंट्स',
      detailedReportMethodologyHeading: 'आंकड़ों की गणना कैसे की गई',
      detailedReportFormulaNotice:
        'उत्सर्जन की गणना मालिक के अपने डेटा से ग्रीनआवाज़ के तय फ़ॉर्मूलों द्वारा की जाती है। जेमिनी का उपयोग केवल जानकारी पढ़ने और सुझाव देने के लिए होता है, गणना के लिए नहीं।',
      detailedReportColFactor: 'गुणांक',
      detailedReportColFactorSource: 'प्रकाशित स्रोत',
      detailedReportColVersion: 'संस्करण',
      detailedReportBasisHeading: 'आधार और स्थिति',
      detailedReportBasisBody:
        'स्व-रिपोर्ट किए गए आंकड़े, किसी तीसरे पक्ष द्वारा ऑडिट नहीं किए गए। ग्रीन पॉइंट्स ग्रीनआवाज़ कार्यक्रम के अंक हैं और ये कार्बन क्रेडिट नहीं हैं।',
      detailedReportDeclarationHeading: 'व्यवसाय मालिक की घोषणा',
      detailedReportDeclarationText:
        'मैं पुष्टि करता/करती हूं कि ऊपर दिए गए आंकड़े मेरे व्यवसाय के रिकॉर्ड से लिए गए हैं।',
      detailedReportSignatureLabel: 'हस्ताक्षर',
      detailedReportDateLabel: 'दिनांक',
      detailedReportFooterGenerated: 'ग्रीनआवाज़ के साथ तैयार',
      detailedReportFooterPageTemplate: 'पृष्ठ {count} / {max}',
      gpLedgerHeading: 'ग्रीन पॉइंट्स खाता-बही',
      gpLedgerColDate: 'दिनांक',
      gpLedgerColAction: 'कार्य',
      gpLedgerColPoints: 'पॉइंट्स',
      gpLedgerColEvidence: 'प्रमाण स्तर',
      gpEvidenceSelfReported: 'स्व-रिपोर्ट किया गया',
      gpEvidenceDocumentAdded: 'दस्तावेज़ जोड़ा गया',
      gpEvidenceThirdParty: 'तीसरे पक्ष द्वारा सत्यापित',
      gpNotAvailableYet: 'अभी उपलब्ध नहीं',
      gpCappedBadge: 'मासिक सीमा पूरी (0 पॉइंट्स)',
      gpRulePlanCap: 'मेरी योजना में हर 100 kg CO₂ बचत पर 10 पॉइंट्स',
      gpRuleBillCap: 'पुष्ट बिल अपलोड पर 50 पॉइंट्स (अधिकतम 5/माह)',
      gpRuleTreeCap: 'पेड़ लगाने के संकल्प पर 20 पॉइंट्स (अधिकतम 10/माह)',
      gpRuleQuoteCap: 'कोटेशन अनुरोध पर 100 पॉइंट्स (अधिकतम 5/माह)',
      gpActionPlanTemplate: 'योजना कदम: {title} ({kg} kg CO₂/माह)',
      gpActionBillConfirmed: 'बिल अपलोड और पुष्टि की गई',
      gpActionTreeTemplate: 'पेड़ लगाने का संकल्प ({count} पेड़)',
      gpActionQuoteTemplate: '{name} को कोटेशन अनुरोध',
      gpUsesHeading: 'आपके पॉइंट्स किस काम आ सकते हैं',
      gpUsesTodayTitle: 'आज उपलब्ध',
      gpUsesTodayBody:
        'प्रगति स्कोर और दिनांक सहित रिकॉर्ड जिसे आप खरीदारों, बैंकों या साझेदारों को दिखा सकते हैं।',
      gpUsesDownloadCsvButton: 'खाता-बही डाउनलोड करें (सीएसवी)',
      gpUsesPdfIncludedNote:
        'आपकी विस्तृत पीडीएफ रिपोर्ट में भी स्वतः शामिल होता है।',
      gpUsesPlannedTitle: 'साझेदारों के साथ प्रस्तावित (अभी उपलब्ध नहीं)',
      gpUsesPlannedDisclaimer:
        'प्रस्तावित। अभी उपलब्ध नहीं। किसी भी लाभ का कोई वादा नहीं।',
      gpUsesPlannedItemLoans: 'साझेदार बैंकों से कम ब्याज दर वाले हरित ऋण',
      gpUsesPlannedItemDiscounts: 'सोलर और स्वच्छ उपकरणों पर विक्रेता छूट',
      gpUsesPlannedItemPriority: 'सत्यापित ऊर्जा साझेदारों से प्राथमिकता कोटेशन',
      gpTotalRowLabel: 'कुल ग्रीन पॉइंट्स',
      step3GenerateCertificateButton: 'प्रमाणपत्र बनाएं',
      moreItemCertificate: 'ग्रीन प्लान प्रमाणपत्र',
      moreItemCertificateDesc:
        'आपकी योजनाबद्ध कार्बन कटौती और फिंगरप्रिंट के साथ एक-पृष्ठ प्रमाणपत्र',
      certFormHeading: 'ग्रीन प्लान प्रमाणपत्र',
      certFormSubtitle:
        'अपनी योजनाबद्ध कार्बन कटौती का एक-पृष्ठ प्रमाणपत्र बनाने के लिए व्यवसाय विवरण भरें।',
      certGenerateButton: 'प्रमाणपत्र पूर्वावलोकन देखें',
      certPreviewBadge: 'एक-पृष्ठ प्रमाणपत्र पूर्वावलोकन (पीडीएफ के समान)',
      certTitle: 'ग्रीन प्लान प्रमाणपत्र',
      certHeadlineTemplate:
        '{name} ने {label} में अपना कार्बन उत्सर्जन {kg} kg CO₂ ({percent}%) कम करने की योजना बनाई है',
      certBaselineLabel: 'वर्तमान कुल उत्सर्जन',
      certPlannedReductionLabel: 'योजनाबद्ध कटौती',
      certMonthlyRupeesLabel: 'अनुमानित बचत / माह',
      certActionsHeading: 'मेरी योजना के उपाय',
      certActionsEmpty:
        'अभी कोई कटौती उपाय चालू नहीं है। सूची दिखाने के लिए "क्या होगा अगर?" में उपाय चालू करें।',
      certPointsHeading: 'ग्रीन पॉइंट्स और प्रमाण स्तर',
      certEvidenceSummaryLabel: 'प्रमाण के अनुसार विवरण',
      certIdLabel: 'प्रमाणपत्र क्रमांक',
      certFingerprintLabel: 'आंकड़ों का फिंगरप्रिंट',
      certFingerprintNote:
        'यह दर्शाता है कि प्रमाणपत्र बनने के बाद आंकड़ों में कोई बदलाव नहीं किया गया है।',
      certOwnerSignatureLabel: 'मालिक के हस्ताक्षर',
      certBottomDisclaimer:
        'स्व-घोषित योजना, प्रकाशित गुणांकों (CEA, IPCC) से मालिक के अपने डेटा पर ग्रीनआवाज़ द्वारा गणना की गई। ऑडिट नहीं किया गया। यह कार्बन क्रेडिट नहीं है। किसी सरकारी संस्था द्वारा जारी नहीं किया गया।',
      certCopySummaryButton: 'सारांश कॉपी करें',
      certCopiedToast: 'सारांश कॉपी हो गया!',
      certMonthLabel: 'महीना (वैकल्पिक)',
      certMonthPlaceholder: 'जैसे: नवंबर 2026',
    },
    serverErrors: {
      INVALID_PAYLOAD:
        'कृपया सही प्रारूप में कम से कम एक बिजली या ईंधन प्रविष्टि भेजें।',
      EMPTY_ENTRIES: 'कृपया कम से कम एक बिजली या ईंधन प्रविष्टि दर्ज करें।',
      TOO_MANY_ENTRIES:
        'बहुत अधिक प्रविष्टियाँ ({count})। अधिकतम अनुमत सीमा {max} है।',
      INVALID_ENTRY:
        '{prefix}हर प्रविष्टि में स्रोत, मात्रा, इकाई और आधार होना ज़रूरी है।',
      UNKNOWN_SOURCE: '{prefix}यह ऊर्जा स्रोत समर्थित नहीं है।',
      UNKNOWN_UNIT: '{prefix}यह इकाई समर्थित नहीं है।',
      UNIT_MISMATCH: '{prefix}इस स्रोत के लिए सही इकाई "{unit}" होनी चाहिए।',
      NON_NUMERIC_QUANTITY: '{prefix}कृपया सही संख्या दर्ज करें।',
      NEGATIVE_QUANTITY: '{prefix}मात्रा शून्य से कम नहीं हो सकती।',
      ABSURD_QUANTITY:
        '{prefix}मात्रा अधिकतम अनुमत सीमा {max} से अधिक है।',
      INVALID_BASIS: '{prefix}कृपया "मापा गया" या "अनुमानित" चुनें।',
      INVALID_LABEL: '{prefix}टिप्पणी {max} अक्षरों या उससे कम होनी चाहिए।',
      INVALID_JSON_BODY: 'अनुरोध डेटा का प्रारूप सही नहीं है।',
      API_NOT_FOUND: 'माँगा गया सर्वर मार्ग उपलब्ध नहीं है।',
      NETWORK_ERROR:
        'अभी सर्वर से संपर्क नहीं हो सका। कृपया इंटरनेट जाँचें और फिर प्रयास करें।',
      INTAKE_INVALID_BODY: 'अनुरोध डेटा सही प्रारूप में नहीं है।',
      INTAKE_INVALID_MODE: 'इनपुट का तरीका टेक्स्ट या ऑडियो होना चाहिए।',
      INTAKE_INVALID_PREVIOUS_ENTRIES:
        'पिछली प्रविष्टियों की जानकारी सही नहीं है।',
      INTAKE_EMPTY_TEXT:
        'कृपया अपने बिजली या ईंधन उपयोग के बारे में कुछ लिखें।',
      INTAKE_TEXT_TOO_LONG:
        'टेक्स्ट बहुत लंबा है ({count} अक्षर)। अधिकतम सीमा {max} अक्षर है।',
      INTAKE_AUDIO_MISSING: 'ऑडियो रिकॉर्डिंग प्राप्त नहीं हुई।',
      INTAKE_AUDIO_MIME_REQUIRED: 'ऑडियो प्रारूप की जानकारी ज़रूरी है।',
      INTAKE_AUDIO_UNSUPPORTED_FORMAT: 'यह ऑडियो प्रारूप समर्थित नहीं है।',
      INTAKE_AUDIO_INVALID_BASE64: 'ऑडियो रिकॉर्डिंग पढ़ी नहीं जा सकी।',
      INTAKE_AUDIO_EMPTY: 'ऑडियो रिकॉर्डिंग खाली है। कृपया फिर से बोलें।',
      INTAKE_AUDIO_TOO_LARGE:
        'ऑडियो रिकॉर्डिंग 2 MB की सीमा से बड़ी है। कृपया 20 सेकंड तक की छोटी क्लिप रिकॉर्ड करें।',
      INTAKE_AUDIO_INVALID_DURATION: 'ऑडियो अवधि शून्य से अधिक होनी चाहिए।',
      INTAKE_AUDIO_TOO_LONG:
        'ऑडियो रिकॉर्डिंग 20 सेकंड की अधिकतम सीमा से लंबी है।',
      INTAKE_QUOTA_EXCEEDED:
        'आवाज़ सहायक अभी व्यस्त है (सीमा पूरी हो गई)। चिंता न करें — मैनुअल फ़ॉर्म से वही सटीक गणना तुरंत हो जाएगी।',
      INTAKE_AI_UNAVAILABLE:
        'आवाज़ सहायक अभी थोड़ी देर के लिए उपलब्ध नहीं है। आप सीधे मैनुअल फ़ॉर्म में अपने बिल दर्ज कर सकते हैं।',
      INTAKE_EXTRACTION_INVALID_JSON:
        'प्राप्त जानकारी का प्रारूप समझ नहीं आया। कृपया फिर प्रयास करें या मैनुअल फ़ॉर्म भरें।',
      INTAKE_EXTRACTION_INVALID_SHAPE:
        'प्राप्त जानकारी सही क्रम में नहीं थी। कृपया फिर बोलें या मैनुअल फ़ॉर्म भरें।',
      INTAKE_EXTRACTION_TOO_MANY:
        'एक साथ बहुत अधिक प्रविष्टियाँ ({max} से ज़्यादा) मिल गईं। कृपया छोटे हिस्सों में बताएँ।',
      INTAKE_EXTRACTION_INVALID_VALUES:
        'कुछ संख्याएँ या इकाइयाँ साफ़ नहीं समझ आईं। कृपया फिर बोलें या मैनुअल फ़ॉर्म का उपयोग करें।',
      INTAKE_PAYLOAD_TOO_LARGE:
        'ऑडियो या अनुरोध बहुत बड़ा है (अधिकतम 2 MB ऑडियो)। कृपया छोटी क्लिप रिकॉर्ड करें या टेक्स्ट बॉक्स का उपयोग करें।',
      INTAKE_RATE_LIMITED:
        'बहुत अधिक अनुरोध हो गए। कृपया {seconds} सेकंड रुकें या मैनुअल फ़ॉर्म का उपयोग करें।',
      BILL_PHOTO_MISSING:
        'बिल फ़ाइल प्राप्त नहीं हुई। कृपया जेपीजी, पीएनजी या पीडीएफ फ़ाइल चुनें या बिल मैनुअल दर्ज करें।',
      BILL_PHOTO_UNSUPPORTED_FORMAT:
        'केवल जेपीजी, पीएनजी और पीडीएफ बिल समर्थित हैं। कृपया सही फ़ाइल चुनें।',
      BILL_PHOTO_INVALID_BASE64:
        'अपलोड की गई बिल फ़ाइल पढ़ी नहीं जा सकी। कृपया फिर प्रयास करें या बिल मैनुअल दर्ज करें।',
      BILL_PHOTO_TOO_LARGE:
        'बिल फ़ाइल 5 MB की सीमा से बड़ी है। कृपया छोटी फ़ाइल चुनें या बिल मैनुअल दर्ज करें।',
      BILL_PHOTO_UNREADABLE:
        'इस फ़ाइल से आपका बिल साफ़ नहीं पढ़ा जा सका। साफ़ फ़ोटो या पीडीएफ आज़माएँ या अपना बिल मैनुअल दर्ज करें।',
      PLANNER_INVALID_BODY: 'अनुरोध डेटा सही प्रारूप में नहीं है।',
      PLANNER_SCENARIO_OBJECT: 'परिदृश्य की जानकारी अधूरी है।',
      PLANNER_UNKNOWN_MEASURE: 'चुना गया उपाय उपलब्ध नहीं है।',
      PLANNER_SOLAR_MODE: 'कृपया मासिक kWh या सिस्टम क्षमता (kWp) चुनें।',
      PLANNER_SOLAR_KWH_INVALID:
        'मासिक सोलर यूनिट (kWh) शून्य या उससे अधिक संख्या होनी चाहिए।',
      PLANNER_SOLAR_KWH_MAX:
        'मासिक सोलर यूनिट अधिकतम सीमा ({max}) से अधिक है।',
      PLANNER_SOLAR_KWP_INVALID:
        'सोलर सिस्टम क्षमता (kWp) शून्य या उससे अधिक संख्या होनी चाहिए।',
      PLANNER_SOLAR_KWP_MAX:
        'सोलर सिस्टम क्षमता अधिकतम सीमा ({max} kWp) से अधिक है।',
      PLANNER_SOLAR_YIELD_INVALID:
        'प्रति kWp मासिक यूनिट शून्य से अधिक होनी चाहिए।',
      PLANNER_SOLAR_YIELD_MAX:
        'प्रति kWp मासिक यूनिट {max} से अधिक नहीं हो सकती।',
      PLANNER_PRICE_INVALID: '{field} शून्य या उससे अधिक संख्या होनी चाहिए।',
      PLANNER_PRICE_MAX: '{field} अधिकतम अनुमत सीमा ({max}) से अधिक है।',
      PLANNER_FUEL_OLD_UNSUPPORTED: 'चुना गया पुराना ईंधन समर्थित नहीं है।',
      PLANNER_FUEL_NEW_UNSUPPORTED: 'चुना गया नया ईंधन समर्थित नहीं है।',
      PLANNER_FUEL_SAME: 'पुराना ईंधन और नया ईंधन अलग-अलग होने चाहिए।',
      PLANNER_FUEL_OLD_QTY_INVALID:
        'पुराने ईंधन की मात्रा शून्य या उससे अधिक संख्या होनी चाहिए।',
      PLANNER_FUEL_OLD_QTY_MAX:
        'पुराने ईंधन की मात्रा अधिकतम सीमा ({max}) से अधिक है।',
      PLANNER_FUEL_NEW_QTY_INVALID:
        'नए ईंधन की मात्रा शून्य या उससे अधिक संख्या होनी चाहिए।',
      PLANNER_FUEL_NEW_QTY_MAX:
        'नए ईंधन की मात्रा अधिकतम सीमा ({max}) से अधिक है।',
      PLANNER_PERCENT_SOURCE_UNSUPPORTED: 'चुना गया ऊर्जा स्रोत समर्थित नहीं है।',
      PLANNER_PERCENT_INVALID:
        'अनुमानित प्रतिशत कमी शून्य या उससे अधिक संख्या होनी चाहिए।',
      PLANNER_PERCENT_MAX:
        'अनुमानित प्रतिशत कमी 100% से अधिक नहीं हो सकती।',
      PLANNER_SCENARIO_TYPE_UNSUPPORTED: 'चुना गया परिदृश्य प्रकार समर्थित नहीं है।',
      PLANNER_SCENARIOS_ARRAY: 'परिदृश्यों की सूची सही नहीं है।',
      PLANNER_SCENARIOS_MAX:
        'बहुत अधिक परिदृश्य ({count})। अधिकतम अनुमत सीमा {max} है।',
      PLANNER_EXTRA_MEASURES_ARRAY: 'कार्य सूची के उपाय सही प्रारूप में नहीं हैं।',
      PLANNER_EXTRA_MEASURES_MAX: 'कार्य सूची में बहुत अधिक उपाय हो गए हैं।',
      EXPLAIN_INVALID_BODY: 'अनुरोध डेटा सही प्रारूप में नहीं है।',
      EXPLAIN_INVALID_KIND: 'व्याख्या का प्रकार उपाय या परिदृश्य होना चाहिए।',
      EXPLAIN_INVALID_LANGUAGE: 'भाषा अंग्रेज़ी या हिन्दी होनी चाहिए।',
      EXPLAIN_MEASURE_REQUIRED: 'व्याख्या के लिए एक उपाय चुनना ज़रूरी है।',
      EXPLAIN_UNSUPPORTED_SOURCE: 'चुना गया ऊर्जा स्रोत समर्थित नहीं है।',
      EXPLAIN_INVALID_NUMBER: 'व्याख्या अनुरोध में कोई संख्या सही नहीं है।',
    },
  },
};

/**
 * Replaces `{placeholder}` tokens inside an i18n template string.
 */
export function formatTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    if (Object.prototype.hasOwnProperty.call(values, key)) {
      return String(values[key]);
    }
    return match;
  });
}

/**
 * Formats numbers using normal ASCII digits (0-9) with Indian grouping.
 */
export function formatNumber(
  value: number,
  lang: Language,
  maxFractionDigits = 2,
): string {
  const locale = lang === 'hi' ? 'hi-IN-u-nu-latn' : 'en-IN';
  try {
    return new Intl.NumberFormat(locale, {
      maximumFractionDigits: maxFractionDigits,
    }).format(value);
  } catch {
    return new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: maxFractionDigits,
    }).format(value);
  }
}

/**
 * Resolves a server error key + params into the requested language.
 */
export function localizeErrorKey(
  key: ServerErrorKey,
  lang: Language,
  params: Record<string, string | number> = {},
): string {
  const bundle = TRANSLATIONS[lang];
  const resolvedParams: Record<string, string | number> = { ...params };

  // Localize well-known field / unit / prefix parameters if provided
  if (
    typeof resolvedParams.priceFieldKey === 'string' &&
    Object.prototype.hasOwnProperty.call(
      bundle.priceFieldNames,
      resolvedParams.priceFieldKey,
    )
  ) {
    resolvedParams.field =
      bundle.priceFieldNames[resolvedParams.priceFieldKey as PriceFieldKey];
  }

  if (
    typeof resolvedParams.unit === 'string' &&
    Object.prototype.hasOwnProperty.call(bundle.units, resolvedParams.unit)
  ) {
    resolvedParams.unit = bundle.units[resolvedParams.unit as EmissionUnit];
  }

  if (typeof resolvedParams.max === 'number') {
    resolvedParams.max = formatNumber(resolvedParams.max, lang, 0);
  }

  if (typeof resolvedParams.row === 'number') {
    resolvedParams.prefix = formatTemplate(bundle.rowPrefixTemplate, {
      row: resolvedParams.row,
    });
  } else if (resolvedParams.prefix === undefined) {
    resolvedParams.prefix = '';
  }

  const baseMessage = formatTemplate(bundle.serverErrors[key], resolvedParams);

  if (typeof resolvedParams.scenarioIndex === 'number') {
    return `${formatTemplate(bundle.scenarioPrefixTemplate, {
      index: resolvedParams.scenarioIndex,
    })}${baseMessage}`;
  }

  return baseMessage;
}

/**
 * Builds a bilingual error payload for server APIs while preserving `error` (English)
 * for backwards-compatible clients and tests.
 */
export function buildBilingualError(
  errorKey: ServerErrorKey,
  errorParams?: Record<string, string | number>,
): {
  error: string;
  errorKey: ServerErrorKey;
  errorParams?: Record<string, string | number>;
  errorLocalized: BilingualMessage;
} {
  const en = localizeErrorKey(errorKey, 'en', errorParams);
  const hi = localizeErrorKey(errorKey, 'hi', errorParams);
  return {
    error: en,
    errorKey,
    ...(errorParams ? { errorParams } : {}),
    errorLocalized: { en, hi },
  };
}

/**
 * Localizes Stage 1 `ValidationFieldError` objects using i18n templates.
 */
export function localizeValidationError(
  err: ValidationFieldError,
  lang: Language,
): string {
  const rowNum = err.index !== undefined ? err.index + 1 : undefined;
  const params: Record<string, string | number> = {};
  if (rowNum !== undefined) params.row = rowNum;
  if (err.details?.count !== undefined) params.count = err.details.count;
  if (err.details?.max !== undefined) params.max = err.details.max;
  if (err.details?.source !== undefined) params.source = err.details.source;
  if (err.details?.unit !== undefined) params.unit = err.details.unit;
  if (err.details?.expectedUnit !== undefined) {
    params.unit = err.details.expectedUnit;
  }

  const keyMap: Record<ValidationFieldError['code'], ServerErrorKey> = {
    INVALID_PAYLOAD: 'INVALID_PAYLOAD',
    EMPTY_ENTRIES: 'EMPTY_ENTRIES',
    TOO_MANY_ENTRIES: 'TOO_MANY_ENTRIES',
    INVALID_ENTRY: 'INVALID_ENTRY',
    UNKNOWN_SOURCE: 'UNKNOWN_SOURCE',
    UNKNOWN_UNIT: 'UNKNOWN_UNIT',
    UNIT_MISMATCH: 'UNIT_MISMATCH',
    NON_NUMERIC_QUANTITY: 'NON_NUMERIC_QUANTITY',
    NEGATIVE_QUANTITY: 'NEGATIVE_QUANTITY',
    ABSURD_QUANTITY: 'ABSURD_QUANTITY',
    INVALID_BASIS: 'INVALID_BASIS',
    INVALID_LABEL: 'INVALID_LABEL',
  };

  if (err.code === 'TOO_MANY_ENTRIES' && params.max === undefined) {
    params.max = 50;
  }
  if (err.code === 'ABSURD_QUANTITY' && params.max === undefined) {
    params.max = 100_000_000;
  }
  if (err.code === 'INVALID_LABEL' && params.max === undefined) {
    params.max = 80;
  }

  return localizeErrorKey(keyMap[err.code] ?? 'INVALID_PAYLOAD', lang, params);
}

/**
 * Builds the deterministic scenario explanation/summary from i18n templates
 * with placeholders `{source}`, `{kg}`, `{percent}` in the requested language.
 */
export function buildScenarioSummaryFromTemplate(
  params: {
    targetSource?: EmissionSourceId;
    emissionsAvoidedKg?: number;
    percentOfCurrentTotal?: number;
    requiresAudit?: boolean;
    hasNeedsReviewFactor?: boolean;
  },
  lang: Language,
): string {
  const bundle = TRANSLATIONS[lang];
  const sourceName = params.targetSource
    ? bundle.sources[params.targetSource]
    : bundle.genericEnergySourceLabel;
  const kgStr = formatNumber(params.emissionsAvoidedKg ?? 0, lang, 2);
  const pctStr = formatNumber(params.percentOfCurrentTotal ?? 0, lang, 1);

  const parts: string[] = [
    formatTemplate(bundle.scenarioSummaryTemplate, {
      source: sourceName,
      kg: kgStr,
      percent: pctStr,
    }),
    params.requiresAudit
      ? bundle.scenarioAuditCaution
      : bundle.scenarioConfirmCaution,
  ];

  if (params.hasNeedsReviewFactor) {
    parts.push(bundle.scenarioNeedsReviewCaution);
  }

  return parts.join(' ');
}
