import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, LoaderCircle, WalletCards } from 'lucide-react'
import { ApiError, type Budget } from './api'

const lisbonDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' })

export function isActiveBudget(budget: Budget) {
  return budget.status === 'Active' || budget.status === 1
}

export function expenseToday() {
  return lisbonDate.format(new Date())
}

export function formatExpenseDate(date: string) {
  return date.slice(0, 10).split('-').reverse().join('/')
}

export function expenseReviewOptions(budgets: Budget[], dates: string[]) {
  const today = expenseToday()
  const eligible = budgets.filter(budget => dates.length > 0 && isActiveBudget(budget) && dates.every(date => {
    const month = date.slice(0, 7)
    return budget.startMonth.slice(0, 7) <= month && month <= budget.endMonth.slice(0, 7)
  }))
  const pastDates = [...new Set(dates.map(date => date.slice(0, 10)))].filter(date => date < today).sort()
  const onlyBudget = eligible.length === 1 ? eligible[0] : undefined
  return { today, eligible, pastDates, onlyBudget, directBudgetId: pastDates.length ? undefined : onlyBudget?.id }
}

export function ExpenseReview({ budgets, dates, onBack, onSave }: {
  budgets: Budget[]
  dates: string[]
  onBack: () => void
  onSave: (budgetId: string | null) => Promise<void>
}) {
  const { today, eligible, pastDates, onlyBudget } = expenseReviewOptions(budgets, dates)
  const [selection, setSelection] = useState<string>()
  const budgetId = onlyBudget?.id ?? (selection === undefined ? eligible.find(budget => budget.isPrimary)?.id || ''
    : eligible.some(budget => budget.id === selection) ? selection : '')
  const [confirmedBudgetStep, setConfirmedBudgetStep] = useState(false)
  const confirmingDate = pastDates.length > 0 && (!!onlyBudget || confirmedBudgetStep)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  const daysAgo = (date: string) => (Date.parse(today) - Date.parse(date)) / 86_400_000

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (inFlight.current) return
    if (!confirmingDate && pastDates.length) {
      setConfirmedBudgetStep(true)
      return
    }
    inFlight.current = true
    setSaving(true)
    setError('')
    try {
      await onSave(budgetId || null)
    } catch (reason) {
      setError(reason instanceof ApiError || reason instanceof Error ? reason.message : 'Não foi possível guardar a despesa.')
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }

  return <form className="modal-form expense-review" onSubmit={submit}>
    {confirmingDate ? <>
      <div className="info-box expense-date-confirmation">
        <CalendarDays aria-hidden="true" />
        <div>
          <strong>{pastDates.length === 1 ? 'Confirma a data da despesa' : 'Confirma as datas das despesas'}</strong>
          <p>Hoje é {formatExpenseDate(today)}.</p>
          <ul>{pastDates.map(date => <li key={date}>
            <strong>{formatExpenseDate(date)}</strong> · há {daysAgo(date)} {daysAgo(date) === 1 ? 'dia' : 'dias'}
          </li>)}</ul>
        </div>
      </div>
      <p className="expense-review-budget"><WalletCards size={16} /> {eligible.find(budget => budget.id === budgetId)?.name || 'Sem orçamento associado'}</p>
    </> : <>
      <label>Orçamento da despesa
        <select value={budgetId} onChange={event => setSelection(event.target.value)}>
          <option value="">Sem orçamento associado</option>
          {eligible.map(budget => <option value={budget.id} key={budget.id}>
            {budget.name}{budget.isPrimary ? ' (principal)' : ''}
          </option>)}
        </select>
      </label>
      {!eligible.length && <p className="expense-review-hint">Não há orçamentos ativos para o mês da despesa.</p>}
    </>}
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="modal-actions">
      <button type="button" className="secondary-button" disabled={saving} onClick={() => {
        setError('')
        if (confirmingDate && !onlyBudget) setConfirmedBudgetStep(false)
        else onBack()
      }}><ArrowLeft size={16} /> Voltar</button>
      <button className="primary-button" disabled={saving}>
        {saving ? <LoaderCircle className="spin" /> : !confirmingDate && pastDates.length ? <ArrowRight /> : <Check />}
        {saving ? 'A guardar…' : confirmingDate ? 'Confirmar e guardar' : pastDates.length ? 'Continuar' : 'Guardar'}
      </button>
    </div>
  </form>
}
