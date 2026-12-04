/**
 * 整個流程的狀態：目前步驟、上傳的檔案與清洗結果。
 * 只存在記憶體（模組層級單例），不寫入任何瀏覽器儲存空間（tech-stack §3.3）。
 */
import { computed, markRaw, reactive } from 'vue'
import { computeMonthlyReport, defaultBaseDate } from '@/calc'
import { addDays } from '@/calc/dates'
import { cleanRecords, type CleanResult } from '@/clean'
import { assignCodes, buildPackage } from '@/package'
import { checkFiles, readCsv, type Encoding, type UploadError } from '@/upload'
import { canGoTo, openUntil as computeOpenUntil } from './wizard'

export interface LoadedFile {
  name: string
  encoding: Encoding
  /** 資料列數（不含欄名列） */
  totalRows: number
}

interface State {
  step: number
  /** 去過最遠的步驟，決定步驟條的勾號 */
  maxStep: number
  /** 回到第 1 步之前所在的步驟，供「繼續」使用 */
  resumeStep: number
  file: LoadedFile | null
  clean: CleanResult | null
  uploadError: UploadError | null
  loading: boolean
  /** 每次載入成功加 1，讓畫面以新檔案重新初始化 */
  loadId: number
  /** 已有資料時選的新檔案，等使用者確認（spec/02 UP-12） */
  replaceFile: File | null
  /** 結帳基準日 `YYYY-MM-DD`；上傳時設為預設值（spec/04 CALC-01） */
  baseDate: string | null
  /** 從報表跳到檢查資料時要標示的待處理列號（spec/05 RPT-13） */
  pendingFocus: number | null
  /** 交接包金額精確到元（spec/06），預設取到萬元 */
  exactAmounts: boolean
  /** 第 5 步貼上的 AI 回覆；離開再回來仍保留，換檔或清除時清空（spec/07） */
  reply: string
}

/** 只接受存在的日期；`<input type="date">` 清空時為空字串 */
function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value
}

const initial = (): State => ({
  step: 0,
  maxStep: 0,
  resumeStep: 1,
  loadId: 0,
  file: null,
  clean: null,
  uploadError: null,
  loading: false,
  replaceFile: null,
  baseDate: null,
  pendingFocus: null,
  exactAmounts: false,
  reply: '',
})

export function createWorkspace() {
  const state = reactive<State>(initial())
  const hasData = computed(() => state.clean !== null)
  /** 最遠可以前往的步驟；步驟條與底部列共用 */
  const openUntil = computed(() => computeOpenUntil(hasData.value, state.clean?.rows.length ?? 0))
  /** 月結報表；第 3 步與交接包共用，基準日改變時整份重算 */
  const report = computed(() =>
    state.clean && state.baseDate ? computeMonthlyReport(state.clean, state.baseDate) : null,
  )

  /** 假名代號：只隨換檔重算，改基準日或金額模式都不重新編號（spec/06 PKG-11） */
  const codes = computed(() => (state.clean ? assignCodes(state.clean.rows) : null))
  /** AI 交接包全文；畫面、複製、下載共用同一份字串。報表沒有任何月份時為 null */
  const packageText = computed(() =>
    report.value && codes.value && state.clean
      ? buildPackage(report.value, codes.value, {
          exact: state.exactAmounts,
          pendingCount: state.clean.pending.length,
        })
      : null,
  )

  function clear() {
    Object.assign(state, { ...initial(), loadId: state.loadId })
  }

  function goTo(step: number) {
    if (!canGoTo(step, openUntil.value)) return
    if (step === 0 && state.step !== 0) state.resumeStep = state.step
    // 標示只在這次跳轉有效，離開檢查資料後就不再標示
    if (step !== 1) state.pendingFocus = null
    state.step = step
    state.maxStep = Math.max(state.maxStep, step)
  }

  function resume() {
    goTo(state.resumeStep)
  }

  async function load(file: File) {
    state.loading = true
    try {
      const result = readCsv(new Uint8Array(await file.arrayBuffer()))
      if (!result.ok) {
        state.uploadError = result.error
        return
      }
      state.file = { name: file.name, encoding: result.encoding, totalRows: result.records.length }
      // 清洗結果只會整份替換，不需要深層響應式
      state.clean = markRaw(cleanRecords(result.records))
      state.baseDate = defaultBaseDate(state.clean.rows)
      state.pendingFocus = null
      state.exactAmounts = false
      state.reply = ''
      state.uploadError = null
      state.loadId += 1
      state.step = 1
      state.maxStep = 1
    } finally {
      state.loading = false
    }
  }

  /**
   * 選檔、拖放、範例檔共用。份數、副檔名、大小不必讀內容，先檢查，已有資料時也不必清除。
   * 範例檔可以在任何步驟選，所以錯誤與換檔確認都切回第 1 步顯示（UP-12、UI-05）。
   */
  async function selectFiles(files: readonly File[]) {
    if (state.loading) return
    const error = checkFiles(files)
    if (error) {
      goTo(0)
      state.uploadError = error
      return
    }
    const file = files[0]
    if (!file) return
    if (hasData.value) {
      goTo(0)
      state.uploadError = null
      state.replaceFile = file
      return
    }
    state.uploadError = null
    await load(file)
  }

  /** 確認換檔：先清除目前的資料，新檔案讀取失敗時停在第 1 步 */
  async function confirmReplace() {
    const file = state.replaceFile
    if (!file) return
    clear()
    await load(file)
  }

  function cancelReplace() {
    state.replaceFile = null
  }

  function setBaseDate(value: string) {
    if (state.clean && isIsoDate(value)) state.baseDate = value
  }

  function resetBaseDate() {
    if (state.clean) state.baseDate = defaultBaseDate(state.clean.rows)
  }

  function setExactAmounts(value: boolean) {
    state.exactAmounts = value
  }

  function setReply(value: string) {
    state.reply = value
  }

  /** 從逾期帳款表跳到第 2 步的待處理清單並標示該列 */
  function showPending(rowNo: number) {
    state.pendingFocus = rowNo
    goTo(1)
  }

  return {
    /** 只讀；一律透過下方的動作修改 */
    state: state as Readonly<State>,
    hasData,
    openUntil,
    report,
    codes,
    packageText,
    selectFiles,
    confirmReplace,
    cancelReplace,
    setBaseDate,
    resetBaseDate,
    setExactAmounts,
    setReply,
    showPending,
    goTo,
    resume,
    clear,
  }
}

export type Workspace = ReturnType<typeof createWorkspace>

let shared: Workspace | null = null

/** 畫面共用同一份狀態 */
export function useWorkspace(): Workspace {
  shared ??= createWorkspace()
  return shared
}
