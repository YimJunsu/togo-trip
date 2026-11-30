/**
 * 방 예산 상한. 지출 한 건 상한(1억)의 열 배. «0을 하나 더 친» 예산이 진행 막대를
 * 0%에 붙여 두는 것을 막는다. DB의 trips_budget_range가 같은 값을 본다.
 */
export const MAX_BUDGET = 1_000_000_000

export type ParsedBudget =
  { ok: true; budget: number | null } | { ok: false; message: string }

/**
 * 예산 입력 → 정수 원. 비우면 «예산 없음»(null)이다. 쉼표·공백·원 허용, 소수점 거절은
 * 지출 금액(lib/expenses/validate.ts의 parseWon)과 같은 규칙이다. 상한만 다르다.
 */
export function parseBudget(input: string): ParsedBudget {
  const cleaned = input.replace(/[\s,원₩]/g, '')
  if (cleaned === '') return { ok: true, budget: null }
  if (!/^\d+$/.test(cleaned)) {
    return {
      ok: false,
      message: '금액은 숫자로만 넣어 주세요. 소수점은 받지 않아요.',
    }
  }
  const won = Number(cleaned)
  if (won <= 0) return { ok: false, message: '0원보다 커야 해요.' }
  if (won > MAX_BUDGET) {
    return { ok: false, message: '예산은 10억 원까지 정할 수 있어요.' }
  }
  return { ok: true, budget: won }
}

/** 서버 경계용. 이미 숫자(또는 null)로 넘어온 값을 같은 규칙으로 본다. */
export function isValidBudget(budget: number | null): boolean {
  return (
    budget === null ||
    (Number.isInteger(budget) && budget > 0 && budget <= MAX_BUDGET)
  )
}

export type CategorySpend = {
  category: string
  amount: number
  /** 쓴 돈 전체 대비. 0 ~ 1. */
  share: number
}

export type BudgetSummary = {
  spent: number
  /** 예산 - 쓴 돈. 넘으면 음수다. */
  remaining: number
  /** 쓴 돈 / 예산. 넘으면 1보다 크다 — 막대는 그리는 쪽에서 1로 자른다. */
  ratio: number
  isOver: boolean
  byCategory: CategorySpend[]
}

/**
 * 예산 대비 쓴 돈. 남은 돈을 저장하지 않는 이유: 지출을 넣고 지울 때마다 두 값을
 * 같이 고쳐야 하고, 한쪽이 빠지면 조용히 어긋난다. 지출 합계에서 매번 다시 낸다.
 *
 * 쓴 돈은 방 전체 기준이다 — 누가 냈는지, 누구 몫인지와 무관하게 이 여행에 나간 돈.
 */
export function summarizeBudget(
  budget: number,
  expenses: readonly { amount: number; category: string }[],
): BudgetSummary {
  const spent = expenses.reduce((sum, e) => sum + e.amount, 0)

  const totals = new Map<string, number>()
  for (const e of expenses) {
    totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount)
  }
  const byCategory = [...totals]
    .map(([category, amount]) => ({
      category,
      amount,
      share: spent === 0 ? 0 : amount / spent,
    }))
    // 많이 쓴 순. 같으면 이름순으로 고정해 새로고침마다 순서가 흔들리지 않게 한다.
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category))

  return {
    spent,
    remaining: budget - spent,
    ratio: spent / budget,
    isOver: spent > budget,
    byCategory,
  }
}
