/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * [CRITICAL AGENT MEMORY & PROTOCOL HOOK — 每次修改代码前必读]
 * 1. 开工前必须先读取 `/AGENT_RULES.md` 与 `/TASK_STATE.md`，评估任务深广度。
 * 2. 动态分阶段（Smart Context 法则）：始终保持在 Smart 上下文最优区间内作业；若任务繁重，必须按实际体量动态拆分为 N 个阶段（Phase 1..N，不限于2-3个），写入 `/TASK_STATE.md` 并单次仅执行当前阶段。
 * 3. Subagent 与严禁自做自查：适合并行/专项处理的任务主动提醒或启用 Subagent；凡涉及检测、Review、Debug、UI 验收，必须使用独立验证进程/Subagent（如 node:test 独立测试、playwright-cli 实机视口审查），绝不能自做自查！
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarcodeLookupResult,
  DataSourceConfig,
  FilteredRecallItem,
  OcrExtractionResult,
  ProductType,
  RecallRecord,
  VerificationQueryInput,
  VerificationResult
} from './types/recall';
import {
  INITIAL_DATA_SOURCES,
  INITIAL_RECALL_RECORDS
} from './data/officialRecalls';
import {
  PRODUCT_CATALOG_ENTRIES,
  buildCatalogBrandTree,
  filterLatestRecallRecords,
  findCatalogBrandByExactOrAlias,
  getCascadingCatalogOptions,
  searchCatalogBrands
} from './data/productCatalog';
import { lookupBarcode } from './data/barcodeLookup';
import { getBatchGuideForBrand } from './data/batchGuides';
import {
  computeLatestDataCutoffDate,
  evaluateRecallCheck,
  parseUnifiedSearchQuery
} from './utils/matchingEngine';
import {
  AppPage,
  DEFAULT_LATEST_RECALLS_LIMIT,
  buildQueryInputFromCatalogSelection,
  isDebugQueryEnabled
} from './utils/recallFormatters';
import {
  computeBarcodeResultSignature,
  extractBarcodeCandidate,
  getBarcodeAutoApplyDelayMs,
  shouldAutoApplyBarcodeResult
} from './utils/barcodeAutoApply';
import {
  RecentCheckRecord,
  clearRecentChecks,
  loadRecentChecks,
  normalizeUserBatchInput,
  parseShareQueryParams,
  removeRecentCheck,
  toQueryInputFromRecentCheck,
  upsertRecentCheck
} from './utils/recentChecks';
import { ComplianceDisclaimerSection } from './components/ComplianceDisclaimerSection';
import { RecallDetailView } from './components/RecallDetailView';
import { ConfirmProductView } from './components/ConfirmProductView';
import { BarcodeLookupModal } from './components/modals/BarcodeLookupModal';
import { BatchGuideModal } from './components/modals/BatchGuideModal';
import {
  CameraCaptureModal,
  CameraCaptureMode
} from './components/modals/CameraCaptureModal';
import { VerificationResultView } from './components/VerificationResultView';
import { HomeHeroStage } from './components/HomeHeroStage';
import { HomeQueryCard } from './components/HomeQueryCard';
import { LatestRecallsSection } from './components/LatestRecallsSection';

export default function App() {
  // 页面路由状态：首页 (HOME) | 产品信息确认 (CONFIRM) | 召回查询结果 (RESULT) | 召回详情页 (RECALL_DETAIL)
  const [currentPage, setCurrentPage] = useState<AppPage>('HOME');
  const [previousPageBeforeDetail, setPreviousPageBeforeDetail] =
    useState<AppPage>('HOME');

  // 核心数据状态（全部来自权威监管平台并持久化缓存，彻底移除虚拟 DEMO 数据）
  const [records, setRecords] = useState<RecallRecord[]>(INITIAL_RECALL_RECORDS);
  const [demoRecords, setDemoRecords] = useState<RecallRecord[]>([]);
  const [dataSources, setDataSources] =
    useState<DataSourceConfig[]>(INITIAL_DATA_SOURCES);

  // =========================================================================
  // 渐进式四步奶粉目录选择状态：
  // 1. 选择品牌 (Brand) → 2. 选择版本/国家 (Version/Market) → 3. 选择系列 (Series) → 4. 选择段位 (Stage)
  // =========================================================================
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [selectedSubBrandId, setSelectedSubBrandId] = useState<string>('');
  const [selectedProductLineId, setSelectedProductLineId] = useState<string>('');
  const [selectedStage, setSelectedStage] = useState<string>('');
  const [selectedSkuId, setSelectedSkuId] = useState<string>('');

  // 品牌搜索词与目录外手动输入品牌模式
  const [brandSearchKeyword, setBrandSearchKeyword] = useState<string>('');
  const [isManualBrandMode, setIsManualBrandMode] = useState<boolean>(false);
  const [manualBrandName, setManualBrandName] = useState<string>('');
  const [manualProductName, setManualProductName] = useState<string>('');

  // 首页批次号、保质期/最佳食用期、生产日期与快速搜索框
  const [homeBatchInput, setHomeBatchInput] = useState<string>('');
  const [homeBestBeforeInput, setHomeBestBeforeInput] = useState<string>('');
  const [homeProdDateInput, setHomeProdDateInput] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [homeHint, setHomeHint] = useState<string | null>(null);

  // P1: 条形码反查与品牌/渠道版本自动锁定状态
  const [showBarcodeModal, setShowBarcodeModal] = useState<boolean>(false);
  const [barcodeInput, setBarcodeInput] = useState<string>('');
  const [cameraCaptureMode, setCameraCaptureMode] =
    useState<CameraCaptureMode | null>(null);

  // P1: 品牌专属罐底喷码图文指引与日期格式对照状态
  const [showBatchGuideModal, setShowBatchGuideModal] = useState<boolean>(false);
  const [guideBrandId, setGuideBrandId] = useState<string>('');

  // P1/P2: 强制性食品安全免责与医疗健康指引合规专区展开状态
  const [isComplianceExpanded, setIsComplianceExpanded] = useState<boolean>(false);

  // 首页「全部品牌」胶囊展开状态与「最新召回记录」展开状态
  const [showAllBrands, setShowAllBrands] = useState<boolean>(false);
  const [showAllLatestRecalls, setShowAllLatestRecalls] =
    useState<boolean>(false);
  const [activeHomeTab, setActiveHomeTab] = useState<'QUERY' | 'RECALLS'>('QUERY');
  const [heroImgError, setHeroImgError] = useState<boolean>(false);
  const [selectedRecallForDetail, setSelectedRecallForDetail] =
    useState<FilteredRecallItem | null>(null);

  // 页面 2（产品信息确认）与核查核心字段
  const [brand, setBrand] = useState('');
  const [productName, setProductName] = useState('');
  const [ageStage, setAgeStage] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [productionDate, setProductionDate] = useState('');
  const [bestBeforeDate, setBestBeforeDate] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [packageSize, setPackageSize] = useState('');
  const [productType, setProductType] = useState<ProductType>('INFANT_FORMULA');
  const [countryOrMarket, setCountryOrMarket] = useState('CN');
  const [includeDemoRecords] = useState(false);

  // 数据加载、OCR 与核查状态
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [canBottomOcrSuccess, setCanBottomOcrSuccess] = useState<string | null>(
    null
  );
  const [confirmReason, setConfirmReason] = useState<string | null>(null);
  const [ocrWarnings, setOcrWarnings] = useState<string[]>([]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] =
    useState<VerificationResult | null>(null);
  const [recentChecks, setRecentChecks] = useState<RecentCheckRecord[]>(() =>
    loadRecentChecks()
  );

  const fileInputHomeRef = useRef<HTMLInputElement | null>(null);
  const fileInputConfirmRef = useRef<HTMLInputElement | null>(null);
  const fileInputBarcodeRef = useRef<HTMLInputElement | null>(null);
  const hasProcessedDeepLinkRef = useRef<boolean>(false);

  // 加载后端本地持久化高速仓库数据状态
  useEffect(() => {
    let isMounted = true;
    setIsDataLoading(true);
    fetch('/api/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!isMounted || !data) return;
        if (Array.isArray(data.records) && data.records.length > 0) {
          setRecords(data.records);
        }
        if (Array.isArray(data.demoRecords)) {
          setDemoRecords(data.demoRecords);
        }
        if (Array.isArray(data.dataSources) && data.dataSources.length > 0) {
          setDataSources(data.dataSources);
        }
      })
      .catch(() => {
        // 离线时使用本地内置权威记录
      })
      .finally(() => {
        if (isMounted) {
          setIsDataLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // 计算产品目录树与当前渐进式级联可选项（仅真实品牌与规格，不含虚拟 DEMO）
  const allCatalogBrands = useMemo(
    () => buildCatalogBrandTree(PRODUCT_CATALOG_ENTRIES, false),
    []
  );

  const searchedBrands = useMemo(
    () => searchCatalogBrands(brandSearchKeyword, allCatalogBrands),
    [brandSearchKeyword, allCatalogBrands]
  );

  const cascadingOptions = useMemo(
    () =>
      getCascadingCatalogOptions({
        brandId: selectedBrandId || null,
        subBrandId: selectedSubBrandId || null,
        productLineId: selectedProductLineId || null,
        stage: selectedStage || null,
        includeDemo: false
      }),
    [selectedBrandId, selectedSubBrandId, selectedProductLineId, selectedStage]
  );

  // 仅使用真实权威官方召回记录
  const allAvailableRecords = useMemo(
    () => (includeDemoRecords ? [...records, ...demoRecords] : [...records]),
    [records, demoRecords, includeDemoRecords]
  );

  // 控制「已收录的召回公告」是否仅锁定当前所选品牌（默认 false：全显所有公告，用户可主动点击“只看该品牌”或“清除筛选”）
  const [onlyShowSelectedBrandRecalls, setOnlyShowSelectedBrandRecalls] =
    useState<boolean>(false);

  // 保质期日历选择器弹窗状态
  const [showExpiryCalendarPopover, setShowExpiryCalendarPopover] =
    useState<boolean>(false);
  const [calendarYear, setCalendarYear] = useState<number>(2026);
  const [calendarMonth, setCalendarMonth] = useState<number>(11);

  const hasActiveCatalogFilter = Boolean(
    selectedBrandId ||
      selectedSubBrandId ||
      selectedProductLineId ||
      selectedStage ||
      selectedSkuId ||
      (isManualBrandMode && manualBrandName.trim())
  );

  // 全量召回公告列表（默认全显）
  const allLatestRecallItems = useMemo(() => {
    return filterLatestRecallRecords(allAvailableRecords, {
      includeDemo: false
    });
  }, [allAvailableRecords]);

  // 针对当前所选品牌/版本/系列/段位的筛选结果
  const brandFilteredRecallItems = useMemo(() => {
    return filterLatestRecallRecords(allAvailableRecords, {
      brandId: selectedBrandId || null,
      manualBrandQuery: isManualBrandMode ? manualBrandName.trim() : null,
      subBrandId: selectedSubBrandId || null,
      productLineId: selectedProductLineId || null,
      stage: selectedStage || null,
      skuId: selectedSkuId || null,
      includeDemo: false
    });
  }, [
    allAvailableRecords,
    selectedBrandId,
    isManualBrandMode,
    manualBrandName,
    selectedSubBrandId,
    selectedProductLineId,
    selectedStage,
    selectedSkuId
  ]);

  // 首页「已收录的召回公告」展示列表：默认全显，仅当用户开启「只看该品牌」时按所选品牌过滤
  const filteredLatestRecallItems = useMemo(() => {
    if (onlyShowSelectedBrandRecalls && hasActiveCatalogFilter) {
      return brandFilteredRecallItems;
    }
    return allLatestRecallItems;
  }, [
    onlyShowSelectedBrandRecalls,
    hasActiveCatalogFilter,
    brandFilteredRecallItems,
    allLatestRecallItems
  ]);

  const currentSelectedBrandShortLabel = useMemo(() => {
    if (isManualBrandMode && manualBrandName.trim()) {
      return manualBrandName.trim();
    }
    if (cascadingOptions.selectedBrand) {
      return cascadingOptions.selectedBrand.brand_name
        .replace(/\s*\(.*?\)\s*/g, '')
        .trim();
    }
    return '所选品牌';
  }, [isManualBrandMode, manualBrandName, cascadingOptions.selectedBrand]);

  const currentRecallFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (currentSelectedBrandShortLabel) {
      parts.push(currentSelectedBrandShortLabel);
    }
    if (selectedSubBrandId) {
      const matchedVer = cascadingOptions.marketVersions.find(
        (v) => v.version_id === selectedSubBrandId
      );
      if (matchedVer) {
        parts.push(matchedVer.label.replace(/\s*\(.*?\)\s*/g, '').trim());
      }
    }
    if (selectedProductLineId) {
      const matchedLine = cascadingOptions.productLines.find(
        (pl) => pl.product_line_id === selectedProductLineId
      );
      if (matchedLine) {
        parts.push(
          matchedLine.product_line_name.replace(/\s*\(.*?\)\s*/g, '').trim()
        );
      }
    }
    if (selectedStage) {
      parts.push(selectedStage);
    }
    return parts.join(' · ');
  }, [
    currentSelectedBrandShortLabel,
    selectedSubBrandId,
    selectedProductLineId,
    selectedStage,
    cascadingOptions.marketVersions,
    cascadingOptions.productLines
  ]);

  const displayedLatestRecallItems = useMemo(() => {
    if (showAllLatestRecalls) {
      return filteredLatestRecallItems;
    }
    return filteredLatestRecallItems.slice(0, DEFAULT_LATEST_RECALLS_LIMIT);
  }, [filteredLatestRecallItems, showAllLatestRecalls]);

  const distinctBrandsCount = useMemo(() => {
    const brandSet = new Set<string>();
    filteredLatestRecallItems.forEach((item) => {
      const rawBrand = item.record.product_brand.split('/')[0].trim();
      if (rawBrand) brandSet.add(rawBrand);
    });
    return Math.max(brandSet.size, 1);
  }, [filteredLatestRecallItems]);

  const latestDataCutoffDate = useMemo(
    () => computeLatestDataCutoffDate(allAvailableRecords, dataSources),
    [allAvailableRecords, dataSources]
  );

  const groupedRecallsByYear = useMemo(() => {
    const map = new Map<string, FilteredRecallItem[]>();
    displayedLatestRecallItems.forEach((item) => {
      const rawDate =
        item.record.announcement_date ||
        (item.record.source_published_at
          ? item.record.source_published_at.slice(0, 10)
          : '2026-01-01');
      const year = rawDate.slice(0, 4) || '2026';
      if (!map.has(year)) {
        map.set(year, []);
      }
      map.get(year)!.push(item);
    });
    const sortedYears = Array.from(map.keys()).sort((a, b) => b.localeCompare(a));
    return sortedYears.map((year) => ({
      year,
      items: map.get(year)!
    }));
  }, [displayedLatestRecallItems]);

  // 渐进式级联交互处理：修改上级选项时，自动重置所有下级选项；若该品牌仅有一个版本，无需用户选择版本，自动选中并直达系列选择
  const handleSelectBrand = (brandId: string) => {
    setHomeHint(null);
    const activeBarcodeDigits = extractBarcodeCandidate(searchQuery).digits;
    if (activeBarcodeDigits && brandId) {
      // 用户手动切换其他品牌或切入手动输入时，记住当前条码已被人工纠偏，避免自动识别再次覆写
      setDismissedSearchBarcode(activeBarcodeDigits);
    }
    if (brandId === '__MANUAL__') {
      setIsManualBrandMode(true);
      setLockedByBarcode(null);
      setSelectedBrandId('');
      setSelectedSubBrandId('');
      setSelectedProductLineId('');
      setSelectedStage('');
      setSelectedSkuId('');
      return;
    }

    setIsManualBrandMode(false);
    setManualBrandName('');
    setManualProductName('');
    setLockedByBarcode(null);
    setSelectedBrandId(brandId);

    if (brandId) {
      const nextBrandOpts = getCascadingCatalogOptions({
        brandId,
        includeDemo: false
      });
      setSelectedSubBrandId(nextBrandOpts.autoSelectedVersionId || '');
    } else {
      setSelectedSubBrandId('');
    }

    // 重置下级：系列、段位与 SKU
    setSelectedProductLineId('');
    setSelectedStage('');
    setSelectedSkuId('');
  };

  const handleSelectSubBrand = (subBrandId: string) => {
    setHomeHint(null);
    setSelectedSubBrandId((prev) => (prev === subBrandId ? '' : subBrandId));
    // 重置下级：产品系列、段位与 SKU
    setSelectedProductLineId('');
    setSelectedStage('');
    setSelectedSkuId('');
  };

  const handleSelectProductLine = (productLineId: string) => {
    setHomeHint(null);
    setSelectedProductLineId((prev) =>
      prev === productLineId ? '' : productLineId
    );
    // 重置下级：段位与 SKU
    setSelectedStage('');
    setSelectedSkuId('');
  };

  const handleSelectStage = (stageVal: string) => {
    setHomeHint(null);
    setSelectedStage((prev) => (prev === stageVal ? '' : stageVal));
    // 重置下级 SKU
    setSelectedSkuId('');
  };

  const handleSelectSku = (skuId: string) => {
    setHomeHint(null);
    setSelectedSkuId(skuId);
  };

  // 记录当前品牌/版本是否由某个条形码自动锁定（当用户改输/改扫另一个条码时自动解除旧锁定，防止旧品牌残留误导）
  const [lockedByBarcode, setLockedByBarcode] = useState<string | null>(null);
  // 记录用户点击「不是这一款？」或手动改选品牌后已纠偏的条码，防止自动识别再次抢锁
  const [dismissedSearchBarcode, setDismissedSearchBarcode] = useState<
    string | null
  >(null);
  const lastAutoAppliedBarcodeSigRef = useRef<string | null>(null);
  const [isRemoteBarcodeLoading, setIsRemoteBarcodeLoading] =
    useState<boolean>(false);

  // 远程 OpenFoodFacts / UPCitemdb / Google Search Grounding 实时条形码补充缓存
  const [remoteBarcodeCache, setRemoteBarcodeCache] = useState<
    Record<string, BarcodeLookupResult>
  >({});

  // P1: 条形码反查与商品/渠道版本自动回填
  const currentBarcodeResult = useMemo(() => {
    if (!barcodeInput.trim()) return null;
    const localRes = lookupBarcode(barcodeInput.trim());
    if (localRes.barcode && remoteBarcodeCache[localRes.barcode]) {
      return remoteBarcodeCache[localRes.barcode];
    }
    return localRes;
  }, [barcodeInput, remoteBarcodeCache]);

  // 首页主搜索框条形码完整性解析（区分 8/12/13/14 完整条码 与 位数异常）
  const searchBarcodeCandidate = useMemo(
    () => extractBarcodeCandidate(searchQuery),
    [searchQuery]
  );

  // 仅当输入为标准完整条码（8/12/13/14 位）时触发条码识别结果
  const detectedSearchBarcode = useMemo(() => {
    if (searchBarcodeCandidate.completeness !== 'COMPLETE') return null;
    const digitsOnly = searchBarcodeCandidate.digits;
    if (remoteBarcodeCache[digitsOnly]) {
      return remoteBarcodeCache[digitsOnly];
    }
    const res = lookupBarcode(digitsOnly);
    if (res && res.found) {
      return res;
    }
    return null;
  }, [searchBarcodeCandidate, remoteBarcodeCache]);

  // 当用户修改或清空条码时，自动重置已纠偏标记与自动锁定签名，确保新条码能正常自动识别
  useEffect(() => {
    const digits = searchBarcodeCandidate.digits;
    if (!digits || searchBarcodeCandidate.completeness !== 'COMPLETE') {
      if (dismissedSearchBarcode) {
        setDismissedSearchBarcode(null);
      }
      lastAutoAppliedBarcodeSigRef.current = null;
      return;
    }
    if (dismissedSearchBarcode && dismissedSearchBarcode !== digits) {
      setDismissedSearchBarcode(null);
    }
  }, [searchBarcodeCandidate, dismissedSearchBarcode]);

  // 当本地条形码仅命中前缀规则 (PREFIX_RULES) 时，自动调用后端 /api/barcode/lookup 四级联网反查
  useEffect(() => {
    const modalCandidate = extractBarcodeCandidate(barcodeInput);
    const candidateCode =
      (modalCandidate.completeness === 'COMPLETE' &&
      currentBarcodeResult?.source === 'PREFIX_RULES'
        ? currentBarcodeResult.barcode
        : '') ||
      (searchBarcodeCandidate.completeness === 'COMPLETE' &&
      detectedSearchBarcode?.source === 'PREFIX_RULES'
        ? detectedSearchBarcode.barcode
        : '');

    if (
      !candidateCode ||
      candidateCode.length < 8 ||
      remoteBarcodeCache[candidateCode]
    ) {
      setIsRemoteBarcodeLoading(false);
      return;
    }

    let cancelled = false;
    setIsRemoteBarcodeLoading(true);
    fetch(`/api/barcode/lookup?code=${encodeURIComponent(candidateCode)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BarcodeLookupResult | null) => {
        if (!cancelled) {
          setRemoteBarcodeCache((prev) => ({
            ...prev,
            [candidateCode]:
              data && data.found ? data : lookupBarcode(candidateCode)
          }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRemoteBarcodeCache((prev) => ({
            ...prev,
            [candidateCode]: lookupBarcode(candidateCode)
          }));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRemoteBarcodeLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    barcodeInput,
    currentBarcodeResult,
    searchBarcodeCandidate,
    detectedSearchBarcode,
    remoteBarcodeCache
  ]);

  const clearLockedBrandSelection = () => {
    setSelectedBrandId('');
    setSelectedSubBrandId('');
    setSelectedProductLineId('');
    setSelectedStage('');
    setSelectedSkuId('');
    setLockedByBarcode(null);
  };

  const handleApplyBarcodeResult = (
    res: BarcodeLookupResult,
    options?: { silentHint?: boolean; skipScroll?: boolean }
  ) => {
    if (!res || !res.found) return;
    setBrandSearchKeyword('');
    lastAutoAppliedBarcodeSigRef.current = computeBarcodeResultSignature(res);

    if (res.brand_id) {
      setIsManualBrandMode(false);
      setLockedByBarcode(res.barcode);
      setSelectedBrandId(res.brand_id);

      // 1. 校验并解析国家版本（sub_brand_id）
      const brandOpts = getCascadingCatalogOptions({
        brandId: res.brand_id,
        includeDemo: false
      });
      let resolvedSubBrandId = res.sub_brand_id || '';
      if (
        resolvedSubBrandId &&
        !brandOpts.marketVersions.some((v) => v.version_id === resolvedSubBrandId)
      ) {
        const byMarket = res.market
          ? brandOpts.marketVersions.find((v) => v.market === res.market)
          : undefined;
        resolvedSubBrandId =
          byMarket?.version_id || brandOpts.autoSelectedVersionId || '';
      } else if (!resolvedSubBrandId) {
        const byMarket = res.market
          ? brandOpts.marketVersions.find((v) => v.market === res.market)
          : undefined;
        resolvedSubBrandId =
          byMarket?.version_id || brandOpts.autoSelectedVersionId || '';
      }
      setSelectedSubBrandId(resolvedSubBrandId);

      // 2. 校验并解析具体产品系列（product_line_id）
      const versionOpts = getCascadingCatalogOptions({
        brandId: res.brand_id,
        subBrandId: resolvedSubBrandId || undefined,
        includeDemo: false
      });
      let resolvedProductLineId = res.product_line_id || '';
      if (
        resolvedProductLineId &&
        !versionOpts.productLines.some(
          (pl) => pl.product_line_id === resolvedProductLineId
        )
      ) {
        resolvedProductLineId =
          versionOpts.productLines.length === 1
            ? versionOpts.productLines[0].product_line_id
            : '';
      } else if (
        !resolvedProductLineId &&
        versionOpts.productLines.length === 1
      ) {
        resolvedProductLineId = versionOpts.productLines[0].product_line_id;
      }
      setSelectedProductLineId(resolvedProductLineId);

      // 3. 校验并自动匹配适用段位（stage）
      const lineOpts = getCascadingCatalogOptions({
        brandId: res.brand_id,
        subBrandId: resolvedSubBrandId || undefined,
        productLineId: resolvedProductLineId || undefined,
        includeDemo: false
      });
      let resolvedStage = res.stage || '';
      if (!resolvedStage && res.product_name) {
        const m = res.product_name.match(/(Pre段|[1-6]段|特医配方|全阶段)/i);
        if (m) {
          resolvedStage = m[1].replace(/^pre段$/i, 'Pre段');
        }
      }
      if (
        resolvedStage &&
        !lineOpts.stages.some((s) => s.stage === resolvedStage)
      ) {
        const fuzzyStage = lineOpts.stages.find(
          (s) =>
            s.stage.toLowerCase() === resolvedStage.toLowerCase() ||
            s.stage.includes(resolvedStage) ||
            resolvedStage.includes(s.stage)
        );
        resolvedStage = fuzzyStage ? fuzzyStage.stage : res.stage || '';
      }
      setSelectedStage(resolvedStage);

      if (res.sku_id) {
        setSelectedSkuId(res.sku_id);
      } else {
        setSelectedSkuId('');
      }
      if (!options?.silentHint) {
        setHomeHint(
          `✅ 条形码反查成功：已自动锁定【${res.brand_name}】${res.market_label ? `（${res.market_label}）` : ''}${res.product_name ? ` · ${res.product_name}` : ''}${resolvedStage ? ` · ${resolvedStage}` : ''}`
        );
      } else {
        setHomeHint(null);
      }
    } else {
      // 未能匹配到具体品牌时，强制清除上一次残留的品牌/系列锁定状态，严防“张冠李戴”
      const hadPreviousSelection = Boolean(
        selectedBrandId ||
          selectedSubBrandId ||
          selectedProductLineId ||
          selectedStage ||
          selectedSkuId
      );
      clearLockedBrandSelection();
      if (!options?.silentHint) {
        setHomeHint(
          hadPreviousSelection
            ? `⚠️ 未能自动匹配条码 [${res.barcode}] 的具体奶粉品牌（仅识别出属【${res.market_label || '海外渠道'}】），已为您清空上一条产品的品牌与系列锁定，请在下方手动选择品牌。`
            : `⚠️ 条形码识别提示：条码 [${res.barcode}] 暂未匹配到具体品牌（仅识别出属【${res.market_label || '海外渠道'}】），请在下方手动选择具体品牌与系列。`
        );
      } else {
        setHomeHint(null);
      }
    }
    setShowBarcodeModal(false);
    if (!options?.skipScroll) {
      setTimeout(() => {
        const targetElem =
          document.getElementById('step-brand') ||
          document.getElementById('home-query-card');
        targetElem?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  };

  // 输入完整条码后自动识别并锁定，免去多余的「一键应用并锁定」点击（除非用户点了「不是这一款？」）
  useEffect(() => {
    const digits = searchBarcodeCandidate.digits;
    if (
      !shouldAutoApplyBarcodeResult({
        digits,
        result: detectedSearchBarcode,
        dismissedBarcode: dismissedSearchBarcode,
        lastAppliedSignature: lastAutoAppliedBarcodeSigRef.current
      })
    ) {
      return;
    }

    const delayMs = getBarcodeAutoApplyDelayMs(digits, detectedSearchBarcode);
    if (delayMs === null || !detectedSearchBarcode) return;

    if (delayMs === 0) {
      handleApplyBarcodeResult(detectedSearchBarcode, {
        silentHint: true,
        skipScroll: true
      });
      return;
    }

    const timer = window.setTimeout(() => {
      handleApplyBarcodeResult(detectedSearchBarcode, {
        silentHint: true,
        skipScroll: true
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [searchBarcodeCandidate, detectedSearchBarcode, dismissedSearchBarcode]);

  // 纠错：用户点击「不是这一款？」时，解除自动锁定并允许直接在下方改选或手动输入
  const handleDismissSearchBarcode = () => {
    const digits = searchBarcodeCandidate.digits;
    if (digits) {
      setDismissedSearchBarcode(digits);
    }
    clearLockedBrandSelection();
    setHomeHint(null);
  };

  // 若误点了「不是这一款？」，支持一键恢复该条码的自动识别
  const handleRestoreSearchBarcode = () => {
    setDismissedSearchBarcode(null);
    lastAutoAppliedBarcodeSigRef.current = null;
    if (detectedSearchBarcode && detectedSearchBarcode.found) {
      handleApplyBarcodeResult(detectedSearchBarcode, {
        silentHint: true,
        skipScroll: true
      });
    }
  };

  // P1: 品牌专属罐底喷码图文指引
  const activeBatchGuide = useMemo(() => {
    const targetBrand = guideBrandId || selectedBrandId;
    return getBatchGuideForBrand(targetBrand);
  }, [guideBrandId, selectedBrandId]);

  // 清除所有目录筛选条件，恢复展示全部召回记录
  const handleClearCatalogFilters = () => {
    setSelectedBrandId('');
    setSelectedSubBrandId('');
    setSelectedProductLineId('');
    setSelectedStage('');
    setSelectedSkuId('');
    setLockedByBarcode(null);
    setDismissedSearchBarcode(null);
    lastAutoAppliedBarcodeSigRef.current = null;
    setBrandSearchKeyword('');
    setIsManualBrandMode(false);
    setManualBrandName('');
    setManualProductName('');
    setHomeBatchInput('');
    setHomeBestBeforeInput('');
    setHomeProdDateInput('');
    setSearchQuery('');
    setHomeHint(null);
    setOnlyShowSelectedBrandRecalls(false);
  };

  // 执行召回核验并进入结果页
  const runVerificationAndShowResult = async (
    queryInput: VerificationQueryInput,
    options?: {
      simulateSourceUnavailable?: boolean;
      simulateStaleData?: boolean;
    }
  ) => {
    setIsVerifying(true);
    const shouldUseDemo = false;
    const cleanedInput: VerificationQueryInput = {
      ...queryInput,
      batchNumber: normalizeUserBatchInput(queryInput.batchNumber || '')
    };
    let finalResult: VerificationResult | null = null;

    try {
      const resp = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: {
            ...cleanedInput,
            includeDemoRecords: shouldUseDemo
          },
          includeDemoRecords: shouldUseDemo,
          simulateSourceUnavailable: options?.simulateSourceUnavailable,
          simulateStaleData: options?.simulateStaleData
        })
      });

      if (resp.ok) {
        const resultData = (await resp.json()) as VerificationResult;
        finalResult = resultData;
        setVerificationResult(resultData);
        if (Array.isArray(resultData.coveredSources)) {
          setDataSources(resultData.coveredSources);
        }
      } else {
        const fallback = evaluateRecallCheck(
          cleanedInput,
          allAvailableRecords,
          dataSources,
          {
            simulateSourceUnavailable: options?.simulateSourceUnavailable,
            simulateStaleData: options?.simulateStaleData
          }
        );
        finalResult = fallback;
        setVerificationResult(fallback);
      }
    } catch {
      const fallback = evaluateRecallCheck(
        cleanedInput,
        allAvailableRecords,
        dataSources,
        {
          simulateSourceUnavailable: options?.simulateSourceUnavailable,
          simulateStaleData: options?.simulateStaleData
        }
      );
      finalResult = fallback;
      setVerificationResult(fallback);
    } finally {
      const resolvedResult = finalResult;
      if (
        resolvedResult &&
        cleanedInput.brand.trim() &&
        !options?.simulateSourceUnavailable
      ) {
        setRecentChecks((prev) =>
          upsertRecentCheck(prev, {
            brand: cleanedInput.brand.trim(),
            productName: cleanedInput.productName || cleanedInput.brand.trim(),
            ageStage: cleanedInput.ageStage || '',
            batchNumber: cleanedInput.batchNumber || '',
            bestBeforeDate: cleanedInput.bestBeforeDate || '',
            countryOrMarket: cleanedInput.countryOrMarket || 'CN',
            brandId: cleanedInput.brandId || null,
            subBrandId: cleanedInput.subBrandId || null,
            productLineId: cleanedInput.productLineId || null,
            skuId: cleanedInput.skuId || null,
            productType: cleanedInput.productType,
            manufacturer: cleanedInput.manufacturer || '',
            packageSize: cleanedInput.packageSize || '',
            status: resolvedResult.status,
            checkedAt: resolvedResult.checkedAt
          })
        );
      }
      setIsVerifying(false);
      setCurrentPage('RESULT');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // 支持安全分享深度链接直达（?brand=...&batch=...）：始终在本地/服务端基于最新官方库实时重新核验，绝不信任 URL 里的结论
  useEffect(() => {
    if (hasProcessedDeepLinkRef.current || isDataLoading) return;
    if (typeof window === 'undefined' || !window.location.search) return;

    const parsedInput = parseShareQueryParams(window.location.search);
    if (!parsedInput) {
      hasProcessedDeepLinkRef.current = true;
      return;
    }

    hasProcessedDeepLinkRef.current = true;
    const matchedBrand = findCatalogBrandByExactOrAlias(
      parsedInput.brand,
      allCatalogBrands
    );
    const enrichedInput: VerificationQueryInput = {
      ...parsedInput,
      brandId: matchedBrand?.brand_id,
      manufacturer: matchedBrand?.manufacturer_name || parsedInput.manufacturer
    };
    if (matchedBrand) {
      setSelectedBrandId(matchedBrand.brand_id);
    }
    if (enrichedInput.batchNumber) {
      setHomeBatchInput(enrichedInput.batchNumber);
    }
    if (enrichedInput.bestBeforeDate) {
      setHomeBestBeforeInput(enrichedInput.bestBeforeDate);
    }
    syncFieldsFromInput(enrichedInput);
    void runVerificationAndShowResult(enrichedInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDataLoading]);

  // 一键复查本地最近核查记录
  const handleQuickRecheckRecent = (item: RecentCheckRecord) => {
    const queryInput = toQueryInputFromRecentCheck(item);
    if (item.brandId) {
      setIsManualBrandMode(false);
      setSelectedBrandId(item.brandId);
      setSelectedSubBrandId(item.subBrandId || '');
      setSelectedProductLineId(item.productLineId || '');
      setSelectedStage(item.ageStage || '');
      setSelectedSkuId(item.skuId || '');
    }
    setHomeBatchInput(item.batchNumber || '');
    setHomeBestBeforeInput(item.bestBeforeDate || '');
    syncFieldsFromInput(queryInput);
    void runVerificationAndShowResult(queryInput);
  };

  const handleRemoveRecentCheck = (id: string) => {
    setRecentChecks((prev) => removeRecentCheck(prev, id));
  };

  const handleClearRecentChecks = () => {
    setRecentChecks(clearRecentChecks());
  };

  // 将结构化输入同步到组件状态
  const syncFieldsFromInput = (input: VerificationQueryInput) => {
    setBrand(input.brand || '');
    setProductName(input.productName || '');
    setAgeStage(input.ageStage || '');
    setManufacturer(input.manufacturer || '');
    setProductionDate(input.productionDate || '');
    setBestBeforeDate(input.bestBeforeDate || '');
    setBatchNumber(input.batchNumber || '');
    setPackageSize(input.packageSize || '');
    setProductType(input.productType || 'INFANT_FORMULA');
    setCountryOrMarket(input.countryOrMarket || 'CN');
  };

  // 页面 1（首页）：点击「查询召回记录」
  const handleHomeSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHomeHint(null);
    setOcrError(null);

    const trimmedSearch = searchQuery.trim();

    // 优先检查：如果顶部快速搜索框输入的是纯条形码（8~14位数字且已识别到商品）
    if (detectedSearchBarcode && detectedSearchBarcode.found) {
      let resolvedBarcode = detectedSearchBarcode;
      if (
        resolvedBarcode.source === 'PREFIX_RULES' &&
        !resolvedBarcode.brand_id &&
        resolvedBarcode.barcode.length >= 8
      ) {
        setIsRemoteBarcodeLoading(true);
        try {
          const resp = await fetch(
            `/api/barcode/lookup?code=${encodeURIComponent(resolvedBarcode.barcode)}`
          );
          if (resp.ok) {
            const remoteData = (await resp.json()) as BarcodeLookupResult;
            if (remoteData && remoteData.found) {
              resolvedBarcode = remoteData;
              setRemoteBarcodeCache((prev) => ({
                ...prev,
                [resolvedBarcode.barcode]: remoteData
              }));
            }
          }
        } catch {
          // 忽略网络异常，保留本地前缀推断结果
        } finally {
          setIsRemoteBarcodeLoading(false);
        }
      }

      handleApplyBarcodeResult(resolvedBarcode);
      // 若该条形码仅识别出国家/渠道前缀但未匹配到具体品牌，已清空旧品牌锁定并提示用户手动选择品牌，不直接发起模糊查询
      if (!resolvedBarcode.brand_id) {
        return;
      }
      const matchedBrandNode = allCatalogBrands.find(
        (b) => b.brand_id === resolvedBarcode.brand_id
      );
      const brandName =
        matchedBrandNode?.aliases[0] ||
        matchedBrandNode?.brand_name ||
        resolvedBarcode.brand_name;
      const isAdultBarcode =
        ['孕产妇配方', '中老年配方', '成人全脂', '成人脱脂'].includes(
          resolvedBarcode.stage || ''
        ) ||
        ['MATERNAL', 'ADULT_FAMILY', 'SENIOR_HEALTH'].includes(
          resolvedBarcode.matchedCatalogEntry?.target_group || ''
        );
      const queryInput: VerificationQueryInput = {
        brand: brandName,
        productName: resolvedBarcode.product_name,
        ageStage: resolvedBarcode.stage || '1段（0—6月龄）',
        manufacturer: matchedBrandNode?.manufacturer_name || '',
        productType:
          resolvedBarcode.stage === '特医配方'
            ? 'SPECIAL_MEDICAL'
            : isAdultBarcode
              ? 'ADULT_MILK_POWDER'
              : 'INFANT_FORMULA',
        countryOrMarket:
          resolvedBarcode.market === 'OTHER'
            ? 'CN'
            : resolvedBarcode.market,
        batchNumber: homeBatchInput.trim(),
        productionDate: homeProdDateInput.trim(),
        bestBeforeDate: homeBestBeforeInput.trim(),
        packageSize: resolvedBarcode.specification || '',
        brandId: resolvedBarcode.brand_id,
        subBrandId: resolvedBarcode.sub_brand_id || null,
        productLineId: resolvedBarcode.product_line_id || null,
        skuId: resolvedBarcode.sku_id || null,
        includeDemoRecords: false
      };
      syncFieldsFromInput(queryInput);
      await runVerificationAndShowResult(queryInput);
      return;
    }

    // 检查：如果用户在渐进式选择器中选择了品牌（或目录外手动输入了品牌）
    const catalogQueryInput = buildQueryInputFromCatalogSelection({
      cascadingOptions,
      isManualBrandMode,
      manualBrandName,
      manualProductName,
      selectedSubBrandId,
      selectedProductLineId,
      selectedStage,
      selectedSkuId,
      homeBatchInput,
      homeProdDateInput,
      homeBestBeforeInput
    });
    if (catalogQueryInput && !trimmedSearch) {
      syncFieldsFromInput(catalogQueryInput);
      await runVerificationAndShowResult(catalogQueryInput);
      return;
    }

    // 如果用户在快速搜索框输入了文本（也可能同时选了品牌或输入了批次号）
    if (trimmedSearch) {
      const combinedQuery = [
        catalogQueryInput?.brand || '',
        trimmedSearch,
        homeBatchInput.trim()
      ]
        .filter(Boolean)
        .join(' ');

      const matchedBrandFromSearch = findCatalogBrandByExactOrAlias(
        trimmedSearch,
        allCatalogBrands
      );
      if (matchedBrandFromSearch && !selectedBrandId) {
        setSelectedBrandId(matchedBrandFromSearch.brand_id);
      }

      const parsed = parseUnifiedSearchQuery(
        combinedQuery,
        allAvailableRecords,
        false
      );

      if (homeProdDateInput.trim() && !parsed.input.productionDate) {
        parsed.input.productionDate = homeProdDateInput.trim();
      }
      if (homeBestBeforeInput.trim() && !parsed.input.bestBeforeDate) {
        parsed.input.bestBeforeDate = homeBestBeforeInput.trim();
      }
      if (matchedBrandFromSearch) {
        parsed.input.brandId = matchedBrandFromSearch.brand_id;
      }

      syncFieldsFromInput(parsed.input);

      if (parsed.needsConfirmation) {
        setConfirmReason(
          parsed.uncertaintyReason ||
            '请补充或确认奶粉品牌与产品名称，以便核对官方召回记录。'
        );
        setOcrWarnings([]);
        setCurrentPage('CONFIRM');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      await runVerificationAndShowResult(parsed.input);
      return;
    }

    // 如果只填了批次号但未选品牌也未填搜索词 -> 进入确认页提示补充品牌
    if (homeBatchInput.trim()) {
      const parsed = parseUnifiedSearchQuery(
        homeBatchInput.trim(),
        allAvailableRecords,
        false
      );
      syncFieldsFromInput(parsed.input);
      if (parsed.needsConfirmation) {
        setConfirmReason(
          parsed.uncertaintyReason ||
            '您输入了批次号，请补充奶粉品牌或产品名称后完成核查。'
        );
        setOcrWarnings([]);
        setCurrentPage('CONFIRM');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      await runVerificationAndShowResult(parsed.input);
      return;
    }

    setHomeHint(
      '请先选择奶粉品牌（或直接输入品牌/产品名称/批次号，或上传奶粉包装照片）。'
    );
  };

  // 将 OCR 识别结果填入状态，并进入确认页供用户核对或修改
  const handleOcrResultReceived = async (
    ocrData: OcrExtractionResult,
    sourceDescription: string
  ) => {
    const cleanVal = (v?: string) => (!v || v === '未能识别' ? '' : v.trim());

    const rawBrand = ocrData.fields.brand?.value?.trim() || '';
    const rawProduct = ocrData.fields.productName?.value?.trim() || '';
    const rawStage = ocrData.fields.ageStage?.value?.trim() || '';
    const rawMfg = ocrData.fields.manufacturer?.value?.trim() || '';
    const rawProdDate = ocrData.fields.productionDate?.value?.trim() || '';
    const rawBestBefore = ocrData.fields.bestBeforeDate?.value?.trim() || '';
    const rawBatch = ocrData.fields.batchNumber?.value?.trim() || '';
    const rawSize = cleanVal(ocrData.fields.packageSize?.value);
    const rawType = ocrData.fields.productType?.value || 'INFANT_FORMULA';
    const rawMarket = ocrData.fields.countryOrMarket?.value || 'CN';

    setBrand(rawBrand === '未能识别' ? '' : rawBrand);
    setProductName(rawProduct === '未能识别' ? '' : rawProduct);
    setAgeStage(rawStage === '未能识别' ? '' : rawStage);
    setManufacturer(rawMfg === '未能识别' ? '' : rawMfg);
    setProductionDate(rawProdDate === '未能识别' ? '' : rawProdDate);
    setBestBeforeDate(rawBestBefore === '未能识别' ? '' : rawBestBefore);
    setBatchNumber(rawBatch === '未能识别' ? '' : rawBatch);
    setPackageSize(rawSize);
    setProductType(rawType);
    setCountryOrMarket(rawMarket);

    // 若 OCR 识别出已知品牌，也同步联动首页品牌选择
    const matchedBrandNode = findCatalogBrandByExactOrAlias(
      rawBrand,
      allCatalogBrands
    );
    if (matchedBrandNode) {
      setSelectedBrandId(matchedBrandNode.brand_id);
    }

    const hasUncertainOrMissingKeyField =
      ocrData.overallConfidence !== 'HIGH' ||
      !rawBrand ||
      rawBrand === '未能识别' ||
      !rawProduct ||
      rawProduct === '未能识别' ||
      !rawBatch ||
      rawBatch === '未能识别' ||
      rawProdDate === '未能识别' ||
      ocrData.fields.batchNumber?.confidence === 'LOW';

    setOcrWarnings(ocrData.warnings || []);
    setConfirmReason(
      hasUncertainOrMissingKeyField
        ? `${sourceDescription}：部分关键信息（如罐底批次号或生产日期）需要您核对或补充。`
        : `${sourceDescription}：已自动识别以下产品与批次信息，请核对无误后点击「确认并查询」。`
    );

    setCurrentPage('CONFIRM');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 处理包装照片文件上传（用于确认页重新上传完整包装照片）
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError(null);
    setHomeHint(null);
    setCanBottomOcrSuccess(null);

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setOcrError('仅支持上传 JPG、PNG 或 WebP 格式的奶粉包装照片。');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setOcrError('照片大小不能超过 5MB。照片仅用于本次识别，不会保存。');
      return;
    }

    setIsOcrLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          const commaIdx = res.indexOf(',');
          resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('读取照片失败'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '包装照片识别失败');
      }

      await handleOcrResultReceived(
        data as OcrExtractionResult,
        `已识别包装照片（${file.name}）`
      );
    } catch (err) {
      setOcrError(
        err instanceof Error
          ? err.message
          : '无法识别该照片，请直接选择品牌或输入批次号查询。'
      );
    } finally {
      setIsOcrLoading(false);
      if (fileInputHomeRef.current) fileInputHomeRef.current.value = '';
      if (fileInputConfirmRef.current) fileInputConfirmRef.current.value = '';
    }
  };

  // 首页罐底喷码拍照/上传智能识别：直接回填「生产批次号」与「保质期/最佳食用期」输入框，无需跳离首页
  const processCanBottomFile = async (file: File) => {
    setOcrError(null);
    setHomeHint(null);
    setCanBottomOcrSuccess(null);

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setOcrError('仅支持上传 JPG、PNG 或 WebP 格式的罐底喷码照片。');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setOcrError('照片大小不能超过 5MB。照片仅用于本次识别，不会保存。');
      return;
    }

    setIsOcrLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          const commaIdx = res.indexOf(',');
          resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('读取照片失败'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '罐底喷码识别失败');
      }

      const ocrData = data as OcrExtractionResult;
      const cleanVal = (v?: string) =>
        !v || v.trim() === '未能识别' ? '' : v.trim();

      const rawBatch = cleanVal(ocrData.fields.batchNumber?.value);
      const rawBestBefore = cleanVal(ocrData.fields.bestBeforeDate?.value);
      const rawProdDate = cleanVal(ocrData.fields.productionDate?.value);
      const rawBrand = cleanVal(ocrData.fields.brand?.value);
      const rawProduct = cleanVal(ocrData.fields.productName?.value);

      const extractedSummary: string[] = [];

      if (rawBatch) {
        setHomeBatchInput(rawBatch);
        setBatchNumber(rawBatch);
        extractedSummary.push(`批次号「${rawBatch}」`);
      }

      if (rawBestBefore) {
        setHomeBestBeforeInput(rawBestBefore);
        setBestBeforeDate(rawBestBefore);
        extractedSummary.push(`保质期「${rawBestBefore}」`);
      } else if (rawProdDate) {
        setHomeProdDateInput(rawProdDate);
        setProductionDate(rawProdDate);
        extractedSummary.push(`生产日期「${rawProdDate}」`);
      }

      if (rawProdDate && rawBestBefore) {
        setHomeProdDateInput(rawProdDate);
        setProductionDate(rawProdDate);
      }

      if (rawBrand) {
        const matchedBrandNode = findCatalogBrandByExactOrAlias(
          rawBrand,
          allCatalogBrands
        );
        if (matchedBrandNode && !selectedBrandId) {
          handleSelectBrand(matchedBrandNode.brand_id);
          extractedSummary.push(
            `品牌「${matchedBrandNode.brand_name.split(' ')[0]}」`
          );
        }
      }

      if (extractedSummary.length > 0) {
        setCanBottomOcrSuccess(
          `已从照片自动提取并填入：${extractedSummary.join('、')}。罐底点阵喷码易受反光影响（请注意核对 0与O、1与I、8与B），确认无误后点击下方「立即查询」。`
        );
      } else if (rawBrand || rawProduct) {
        if (!searchQuery.trim()) {
          setSearchQuery([rawBrand, rawProduct].filter(Boolean).join(' '));
        }
        setHomeHint(
          `已从照片识别出产品「${[rawBrand, rawProduct].filter(Boolean).join(' ')}」，但未检测到清晰的罐底批次号或保质期，请对准罐底喷码重拍或手动输入。`
        );
      } else {
        setOcrError(
          '未能从照片中清晰识别出罐底批次号或保质期，请对准罐底喷码重新拍摄，或直接手动输入。'
        );
      }
    } catch (err) {
      setOcrError(
        err instanceof Error
          ? err.message
          : '无法识别该照片，请直接手动输入罐底批次号或保质期。'
      );
    } finally {
      setIsOcrLoading(false);
      if (fileInputHomeRef.current) fileInputHomeRef.current.value = '';
    }
  };

  const handleCanBottomPhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processCanBottomFile(file);
  };

  // 处理实时摄像头扫描到条形码数字（或图片提取出条形码）后的统一锁定与回填逻辑
  const handleDirectBarcodeDetected = async (code: string) => {
    const cleanCode = code.trim();
    if (!cleanCode) return;
    setOcrError(null);
    setHomeHint(null);
    setSearchQuery(cleanCode);
    setBarcodeInput(cleanCode);
    setBrandSearchKeyword('');

    let resolvedRes =
      remoteBarcodeCache[cleanCode] || lookupBarcode(cleanCode);
    if (
      resolvedRes.source === 'PREFIX_RULES' &&
      !resolvedRes.brand_id &&
      cleanCode.length >= 8
    ) {
      try {
        const remoteResp = await fetch(
          `/api/barcode/lookup?code=${encodeURIComponent(cleanCode)}`
        );
        if (remoteResp.ok) {
          const remoteData = (await remoteResp.json()) as BarcodeLookupResult;
          if (remoteData && remoteData.found) {
            resolvedRes = remoteData;
            setRemoteBarcodeCache((prev) => ({
              ...prev,
              [cleanCode]: remoteData
            }));
          }
        }
      } catch {
        // 保留本地前缀推断结果
      }
    }

    if (resolvedRes && resolvedRes.found) {
      setDismissedSearchBarcode(null);
      handleApplyBarcodeResult(resolvedRes, {
        silentHint: true,
        skipScroll: true
      });
    } else {
      setHomeHint(`已识别出条形码「${cleanCode}」并填入主搜索框。`);
    }
  };

  // 处理首页「扫码」拍照或上传包装条码图片识别（直接在主界面回填并锁定品牌）
  const processBarcodeFile = async (file: File) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setOcrError('仅支持上传 JPG、PNG 或 WebP 格式的条形码照片');
      if (fileInputBarcodeRef.current) fileInputBarcodeRef.current.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setOcrError('照片文件大小不能超过 5MB');
      if (fileInputBarcodeRef.current) fileInputBarcodeRef.current.value = '';
      return;
    }

    setOcrError(null);
    setHomeHint(null);
    setIsOcrLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          const commaIdx = res.indexOf(',');
          resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('读取照片失败'));
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '条码图片识别失败');
      }

      const ocrData = data as OcrExtractionResult;
      const rawBatch = ocrData.fields.batchNumber?.value || '';
      const rawText = ocrData.rawExtractedText || '';
      const barcodeMatch =
        rawText.match(/\b\d{8,14}\b/) ||
        (rawBatch.length >= 8 &&
        rawBatch.length <= 14 &&
        /^\d+$/.test(rawBatch)
          ? [rawBatch]
          : null);

      if (barcodeMatch) {
        await handleDirectBarcodeDetected(barcodeMatch[0]);
      } else if (
        ocrData.fields.brand?.value &&
        ocrData.fields.brand?.value !== '未能识别'
      ) {
        const matchedBrand = findCatalogBrandByExactOrAlias(
          ocrData.fields.brand.value,
          allCatalogBrands
        );
        if (matchedBrand) {
          setSelectedBrandId(matchedBrand.brand_id);
          setHomeHint(
            `已从包装照片识别出品牌【${matchedBrand.aliases[0] || matchedBrand.brand_name}】并自动选中。`
          );
        } else {
          setSearchQuery(ocrData.fields.brand.value);
          setBrandSearchKeyword(ocrData.fields.brand.value);
          setHomeHint(
            `已从包装照片识别出品牌关键词「${ocrData.fields.brand.value}」。`
          );
        }
      } else if (rawBatch && rawBatch !== '未能识别') {
        setHomeBatchInput(rawBatch);
        setHomeHint(`已从照片识别出批号「${rawBatch}」并填入罐底批号框。`);
      } else {
        setOcrError(
          '未能从照片中清晰识别出条形码，请对准包装条形码重新拍摄，或直接在输入框中输入条码数字。'
        );
      }
    } catch (err) {
      setOcrError(
        err instanceof Error
          ? err.message
          : '未能识别条码，请直接在输入框中输入条码数字。'
      );
    } finally {
      setIsOcrLoading(false);
      if (fileInputBarcodeRef.current) fileInputBarcodeRef.current.value = '';
    }
  };

  const handleBarcodePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processBarcodeFile(file);
  };

  // 使用内置示例包装图进行 OCR 识别（全部采用真实权威品牌样本）
  const handleSampleOcr = async (
    samplePreset:
      | 'CLEAR_NARA_RECALL'
      | 'CN_APTAMIL_OVERSEAS_LABEL'
      | 'BLURRY_GERBER_LOT'
      | 'CN_FEIHE_NORMAL_LABEL',
    label: string
  ) => {
    setOcrError(null);
    setIsOcrLoading(true);
    try {
      const resp = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ samplePreset })
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || '示例识别失败');
      }
      await handleOcrResultReceived(data as OcrExtractionResult, label);
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : '示例识别失败');
    } finally {
      setIsOcrLoading(false);
    }
  };

  // 页面 2（产品信息确认）：点击「确认并查询」
  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBrand = brand.trim();
    const cleanProduct =
      productName.trim() || (cleanBrand ? `${cleanBrand}配方奶粉` : '');
    const cleanBatch =
      batchNumber.trim() === '未能识别' ? '' : batchNumber.trim();
    const cleanProdDate =
      productionDate.trim() === '未能识别' ? '' : productionDate.trim();
    const cleanBestBefore =
      bestBeforeDate.trim() === '未能识别' ? '' : bestBeforeDate.trim();

    const parsedFromBrand = cleanBrand
      ? parseUnifiedSearchQuery(
          `${cleanBrand} ${cleanProduct} ${cleanBatch}`.trim(),
          allAvailableRecords,
          includeDemoRecords
        )
      : null;

    const resolvedMarket =
      parsedFromBrand?.input.countryOrMarket || countryOrMarket || 'CN';

    const matchedBrandNode = findCatalogBrandByExactOrAlias(
      cleanBrand,
      allCatalogBrands
    );

    const queryInput: VerificationQueryInput = {
      brand: cleanBrand,
      productName: cleanProduct,
      ageStage: ageStage.trim(),
      manufacturer: manufacturer.trim(),
      productType,
      countryOrMarket: resolvedMarket,
      batchNumber: cleanBatch,
      productionDate: cleanProdDate,
      bestBeforeDate: cleanBestBefore,
      packageSize:
        packageSize.trim() || parsedFromBrand?.input.packageSize || '',
      brandId: matchedBrandNode?.brand_id,
      includeDemoRecords
    };

    await runVerificationAndShowResult(queryInput);
  };

  // 打开某条召回公告的「召回详情页」
  const handleOpenRecallDetail = (
    item: FilteredRecallItem,
    fromPage: AppPage = currentPage
  ) => {
    setSelectedRecallForDetail(item);
    setPreviousPageBeforeDetail(fromPage);
    setCurrentPage('RECALL_DETAIL');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 重新查询：返回首页（并清理已消费的分享参数，避免刷新重复跳转）
  const handleRestartQuery = () => {
    setSearchQuery('');
    setHomeHint(null);
    setOcrError(null);
    setCurrentPage('HOME');
    if (typeof window !== 'undefined' && window.location.search) {
      const keepDebug = isDebugQueryEnabled(window.location.search)
        ? '?debug=1'
        : '';
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${keepDebug}`
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // P1-3 & P2-1: 强制性食品安全免责与医疗健康指引合规专区
  const renderComplianceDisclaimerSection = () => (
    <ComplianceDisclaimerSection
      isComplianceExpanded={isComplianceExpanded}
      setIsComplianceExpanded={setIsComplianceExpanded}
    />
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)] font-sans antialiased relative">
      {/* =================================================================== */}
      {/* 实时摄像头取景 / 拍照 / 本地相册双通道弹窗（兼容 MacBook / 手机 / 微信小程序） */}
      {/* =================================================================== */}
      {cameraCaptureMode && (
        <CameraCaptureModal
          mode={cameraCaptureMode}
          onClose={() => setCameraCaptureMode(null)}
          onCaptureFile={(file) => {
            if (cameraCaptureMode === 'BARCODE') {
              void processBarcodeFile(file);
            } else {
              void processCanBottomFile(file);
            }
          }}
          onBarcodeDetected={(code) => {
            void handleDirectBarcodeDetected(code);
          }}
          onSelectFromAlbum={() => {
            if (cameraCaptureMode === 'BARCODE') {
              fileInputBarcodeRef.current?.click();
            } else {
              fileInputHomeRef.current?.click();
            }
          }}
        />
      )}

      {/* =================================================================== */}
      {/* P1 模态弹窗：条形码 (GTIN) 识别与品牌自动锁定 */}
      {/* =================================================================== */}
      {showBarcodeModal && (
        <BarcodeLookupModal
          barcodeInput={barcodeInput}
          setBarcodeInput={setBarcodeInput}
          lockedByBarcode={lockedByBarcode}
          clearLockedBrandSelection={clearLockedBrandSelection}
          currentBarcodeResult={currentBarcodeResult}
          isRemoteBarcodeLoading={isRemoteBarcodeLoading}
          remoteBarcodeCache={remoteBarcodeCache}
          handleApplyBarcodeResult={handleApplyBarcodeResult}
          setShowBarcodeModal={setShowBarcodeModal}
          fileInputBarcodeRef={fileInputBarcodeRef}
          handleBarcodePhotoUpload={handleBarcodePhotoUpload}
        />
      )}

      {/* =================================================================== */}
      {/* P1 模态弹窗：品牌专属罐底/包装喷码与保质期图文指引 */}
      {/* =================================================================== */}
      {showBatchGuideModal && (
        <BatchGuideModal
          activeBatchGuide={activeBatchGuide}
          guideBrandId={guideBrandId}
          selectedBrandId={selectedBrandId}
          setGuideBrandId={setGuideBrandId}
          setShowBatchGuideModal={setShowBatchGuideModal}
          fileInputHomeRef={fileInputHomeRef}
          onOpenCanBottomCamera={() => setCameraCaptureMode('CAN_BOTTOM')}
        />
      )}
      {/* =================================================================== */}
      {/* 页面 1：首页 (HOME) — 移动端优先 (Mobile-First) 暖奶白×森林绿母婴安心界面 */}
      {/* =================================================================== */}
      {currentPage === 'HOME' && (
        <main
          data-testid="page-home"
          className="spec-page flex-1 space-y-4 sm:space-y-5"
        >
          {/* 1 & 2. 顶栏 + 首屏 Hero 一体化开放式暖光舞台（消除独立边框盒子的割裂感，与下方查询卡片无痕衔接） */}
          <HomeHeroStage
            heroImgError={heroImgError}
            setHeroImgError={setHeroImgError}
            setActiveHomeTab={setActiveHomeTab}
            latestDataCutoffDate={latestDataCutoffDate}
          />

          {/* 3. 核心查询主卡片（#home-query-card）— 向上自然叠入 Hero 暖光毛毯前景，形成上下一体视觉流 */}
          <HomeQueryCard
            activeHomeTab={activeHomeTab}
            setActiveHomeTab={setActiveHomeTab}
            allLatestRecallItems={allLatestRecallItems}
            hasActiveCatalogFilter={hasActiveCatalogFilter}
            handleClearCatalogFilters={handleClearCatalogFilters}
            handleHomeSearchSubmit={handleHomeSearchSubmit}
            isDataLoading={isDataLoading}
            isOcrLoading={isOcrLoading}
            isVerifying={isVerifying}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            brandSearchKeyword={brandSearchKeyword}
            setBrandSearchKeyword={setBrandSearchKeyword}
            lockedByBarcode={lockedByBarcode}
            clearLockedBrandSelection={clearLockedBrandSelection}
            homeHint={homeHint}
            setHomeHint={setHomeHint}
            allCatalogBrands={allCatalogBrands}
            searchedBrands={searchedBrands}
            showAllBrands={showAllBrands}
            setShowAllBrands={setShowAllBrands}
            selectedBrandId={selectedBrandId}
            isManualBrandMode={isManualBrandMode}
            handleSelectBrand={handleSelectBrand}
            manualBrandName={manualBrandName}
            setManualBrandName={setManualBrandName}
            manualProductName={manualProductName}
            setManualProductName={setManualProductName}
            setShowBarcodeModal={setShowBarcodeModal}
            searchBarcodeCandidate={searchBarcodeCandidate}
            detectedSearchBarcode={detectedSearchBarcode}
            dismissedSearchBarcode={dismissedSearchBarcode}
            isRemoteBarcodeLoading={isRemoteBarcodeLoading}
            remoteBarcodeCache={remoteBarcodeCache}
            onDismissSearchBarcode={handleDismissSearchBarcode}
            onRestoreSearchBarcode={handleRestoreSearchBarcode}
            cascadingOptions={cascadingOptions}
            selectedSubBrandId={selectedSubBrandId}
            handleSelectSubBrand={handleSelectSubBrand}
            selectedProductLineId={selectedProductLineId}
            handleSelectProductLine={handleSelectProductLine}
            selectedStage={selectedStage}
            handleSelectStage={handleSelectStage}
            selectedSkuId={selectedSkuId}
            handleSelectSku={handleSelectSku}
            setGuideBrandId={setGuideBrandId}
            setShowBatchGuideModal={setShowBatchGuideModal}
            homeBatchInput={homeBatchInput}
            setHomeBatchInput={setHomeBatchInput}
            canBottomOcrSuccess={canBottomOcrSuccess}
            setCanBottomOcrSuccess={setCanBottomOcrSuccess}
            fileInputBarcodeRef={fileInputBarcodeRef}
            handleBarcodePhotoUpload={handleBarcodePhotoUpload}
            onOpenBarcodeCamera={() => setCameraCaptureMode('BARCODE')}
            fileInputHomeRef={fileInputHomeRef}
            handleCanBottomPhotoUpload={handleCanBottomPhotoUpload}
            onOpenCanBottomCamera={() => setCameraCaptureMode('CAN_BOTTOM')}
            homeBestBeforeInput={homeBestBeforeInput}
            setHomeBestBeforeInput={setHomeBestBeforeInput}
            showExpiryCalendarPopover={showExpiryCalendarPopover}
            setShowExpiryCalendarPopover={setShowExpiryCalendarPopover}
            calendarYear={calendarYear}
            setCalendarYear={setCalendarYear}
            calendarMonth={calendarMonth}
            setCalendarMonth={setCalendarMonth}
            ocrError={ocrError}
            selectedBrandHasRecalls={
              hasActiveCatalogFilter && brandFilteredRecallItems.length > 0
            }
            recentChecks={recentChecks}
            onQuickRecheckRecent={handleQuickRecheckRecent}
            onRemoveRecentCheck={handleRemoveRecentCheck}
            onClearRecentChecks={handleClearRecentChecks}
          />

          {/* 4. 已收录的召回公告卡片（默认全显，支持手动“只看该品牌”与“清除筛选”） */}
          <LatestRecallsSection
            hasActiveCatalogFilter={hasActiveCatalogFilter}
            onlyShowSelectedBrandRecalls={onlyShowSelectedBrandRecalls}
            setOnlyShowSelectedBrandRecalls={setOnlyShowSelectedBrandRecalls}
            currentSelectedBrandShortLabel={currentSelectedBrandShortLabel}
            brandFilteredRecallItems={brandFilteredRecallItems}
            filteredLatestRecallItems={filteredLatestRecallItems}
            distinctBrandsCount={distinctBrandsCount}
            latestDataCutoffDate={latestDataCutoffDate}
            currentRecallFilterSummary={currentRecallFilterSummary}
            isDataLoading={isDataLoading}
            displayedLatestRecallItems={displayedLatestRecallItems}
            groupedRecallsByYear={groupedRecallsByYear}
            showAllLatestRecalls={showAllLatestRecalls}
            setShowAllLatestRecalls={setShowAllLatestRecalls}
            handleOpenRecallDetail={handleOpenRecallDetail}
          />

          {/* 5. 法定合规声明与国家级追溯通道专区 */}
          {renderComplianceDisclaimerSection()}

          {/* 6. 页面底部说明 */}
          <footer className="pt-1 text-center">
            <p
              data-testid="home-disclaimer-line"
              className="text-[12px] text-[var(--muted)]"
            >
              信息仅供召回记录核查参考，不构成产品安全保证。
            </p>
          </footer>
        </main>
      )}

      {/* =================================================================== */}
      {/* 召回详情页 (RECALL_DETAIL) — 独立模块化视图组件 */}
      {/* =================================================================== */}
      {currentPage === 'RECALL_DETAIL' && selectedRecallForDetail && (
        <RecallDetailView
          selectedRecallForDetail={selectedRecallForDetail}
          previousPageBeforeDetail={previousPageBeforeDetail}
          onNavigateBack={() => setCurrentPage(previousPageBeforeDetail)}
          onCheckThisProduct={(rec) => {
            setBrand(rec.product_brand.split('/')[0].trim());
            setProductName(rec.product_name_zh || rec.product_name);
            setAgeStage(
              rec.formula_category_and_stage ||
                (rec.affected_stages && rec.affected_stages[0]) ||
                '1段（0—6月龄）'
            );
            setManufacturer(rec.manufacturer_name || '');
            setPackageSize(rec.package_size.split('/')[0].trim());
            setCountryOrMarket(rec.country_or_market || 'CN');
            setBatchNumber('');
            setConfirmReason(
              `已带入「${rec.product_name_zh || rec.product_name}」，请输入您手中奶粉罐底的批次号进行精确比对。`
            );
            setCurrentPage('CONFIRM');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* =================================================================== */}
      {/* 页面 2：产品信息确认 (CONFIRM) — 独立模块化视图组件 */}
      {/* =================================================================== */}
      {currentPage === 'CONFIRM' && (
        <ConfirmProductView
          hasVerificationResult={Boolean(verificationResult)}
          onNavigateBack={() =>
            setCurrentPage(verificationResult ? 'RESULT' : 'HOME')
          }
          fileInputConfirmRef={fileInputConfirmRef}
          isOcrLoading={isOcrLoading}
          isVerifying={isVerifying}
          isDataLoading={isDataLoading}
          onPhotoUpload={handlePhotoUpload}
          confirmReason={confirmReason}
          ocrWarnings={ocrWarnings}
          onSampleOcr={handleSampleOcr}
          onConfirmSubmit={handleConfirmSubmit}
          allCatalogBrands={allCatalogBrands}
          brand={brand}
          setBrand={setBrand}
          productName={productName}
          setProductName={setProductName}
          batchNumber={batchNumber}
          setBatchNumber={setBatchNumber}
          ageStage={ageStage}
          setAgeStage={setAgeStage}
          productionDate={productionDate}
          setProductionDate={setProductionDate}
          bestBeforeDate={bestBeforeDate}
          setBestBeforeDate={setBestBeforeDate}
          manufacturer={manufacturer}
          setManufacturer={setManufacturer}
        />
      )}

      {/* =================================================================== */}
      {/* 页面 3：召回查询结果 (RESULT) — 严格遵循 UI v1.0 四态判读面板 (.spec-result) */}
      {/* =================================================================== */}
      {currentPage === 'RESULT' && verificationResult && (
        <VerificationResultView
          verificationResult={verificationResult}
          brand={brand}
          productName={productName}
          ageStage={ageStage}
          batchNumber={batchNumber}
          productionDate={productionDate}
          bestBeforeDate={bestBeforeDate}
          manufacturer={manufacturer}
          dataSources={dataSources}
          isComplianceExpanded={isComplianceExpanded}
          setIsComplianceExpanded={setIsComplianceExpanded}
          setConfirmReason={setConfirmReason}
          setCurrentPage={setCurrentPage}
          handleRestartQuery={handleRestartQuery}
          handleOpenRecallDetail={handleOpenRecallDetail}
          syncFieldsFromInput={syncFieldsFromInput}
          runVerificationAndShowResult={runVerificationAndShowResult}
        />
      )}
    </div>
  );
}
