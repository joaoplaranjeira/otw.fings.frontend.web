import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  Archive, ArrowDownRight, ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronRight,
  CircleDollarSign, Landmark, LoaderCircle, Pencil, PiggyBank, Plus, ReceiptText, Repeat2,
  ShieldCheck, TrendingDown, TrendingUp, WalletCards, X,
} from 'lucide-react'
import {
  api, ApiError, type Loan, type LoanPaymentPlan, type LoanPaymentType, type LoanStatus,
  type RecurringExpense, type SavingsAccount, type SavingsTransactionType,
} from './api'

const euro = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' })
const todayIso = new Date().toLocaleDateString('sv-SE')
const transactionLabels: Record<SavingsTransactionType, string> = {
  InitialDeposit: 'Saldo inicial', Deposit: 'Depósito', Interest: 'Juros', Withdrawal: 'Levantamento', Fee: 'Comissão',
}
const paymentLabels: Record<LoanPaymentType, string> = {
  RegularPayment: 'Prestação', ExtraAmortization: 'Amortização extraordinária', Adjustment: 'Ajuste',
}
const statusLabels: Record<LoanStatus, string> = { Active: 'Ativo', Paid: 'Liquidado', Cancelled: 'Cancelado' }

function formatDate(value?: string | null) {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '—'
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="asset-empty"><WalletCards /><strong>Ainda não há dados</strong><p>{children}</p></div>
}

function Feedback({ error, success }: { error?: string; success?: string }) {
  if (!error && !success) return null
  return <div className={`asset-feedback ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>{error ? <X /> : <Check />}<span>{error || success}</span></div>
}

function Modal({ title, subtitle, onClose, children, locked = false }: { title: string; subtitle: string; onClose: () => void; children: ReactNode; locked?: boolean }) {
  return <div className="modal-layer"><button className="modal-scrim" onClick={onClose} disabled={locked} /><div className="modal-card asset-modal" role="dialog" aria-modal="true" aria-label={title}><div className="modal-head"><div><h2>{title}</h2><p>{subtitle}</p></div><button onClick={onClose} disabled={locked} aria-label="Fechar"><X /></button></div>{children}</div></div>
}

type SavingsModalKind = 'account' | 'transaction'

function SavingsAccountModal({ householdId, token, account, onClose, onSaved }: { householdId: string; token: string; account?: SavingsAccount; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: account?.name || '', institution: account?.institution || '', description: account?.description || '', initialBalance: '', initialBalanceDate: todayIso, isActive: account?.isActive ?? true })
  const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      if (account) await api.updateSavingsAccount(householdId, account.id, { name: form.name.trim(), institution: form.institution.trim() || null, description: form.description.trim() || null, isActive: form.isActive }, token)
      else await api.createSavingsAccount(householdId, { name: form.name.trim(), institution: form.institution.trim() || null, description: form.description.trim() || null, initialBalance: form.initialBalance ? Number(form.initialBalance) : undefined, initialBalanceDate: form.initialBalance ? form.initialBalanceDate : null }, token)
      onSaved(); onClose()
    } catch (reason) { setError(errorMessage(reason, 'Não foi possível guardar a conta poupança.')) } finally { setSaving(false) }
  }
  return <Modal title={account ? 'Editar conta poupança' : 'Nova conta poupança'} subtitle={account ? 'Atualiza os dados ou arquiva esta conta.' : 'Organiza uma reserva e acompanha todos os movimentos.'} onClose={onClose} locked={saving}><form className="modal-form asset-form" onSubmit={submit}><label>Nome da conta<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Fundo de emergência" /></label><div className="input-pair"><label>Instituição<input value={form.institution} onChange={e => setForm({ ...form, institution: e.target.value })} placeholder="Banco" /></label>{!account && <label>Saldo inicial <small>Opcional</small><input type="number" min="0" step="0.01" value={form.initialBalance} onChange={e => setForm({ ...form, initialBalance: e.target.value })} placeholder="0,00" /></label>}</div>{!account && form.initialBalance && Number(form.initialBalance) > 0 && <label>Data do saldo inicial<input type="date" required value={form.initialBalanceDate} onChange={e => setForm({ ...form, initialBalanceDate: e.target.value })} /></label>}<label>Descrição <small>Opcional</small><textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Objetivo desta poupança" /></label>{account && <label className="asset-toggle"><input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} /><span><strong>Conta ativa</strong><small>Contas arquivadas deixam de aceitar movimentos.</small></span></label>}<Feedback error={error} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancelar</button><button className="primary-button" disabled={saving}>{saving ? <LoaderCircle className="spin" /> : <Check />} Guardar</button></div></form></Modal>
}

function SavingsTransactionModal({ householdId, token, account, onClose, onSaved }: { householdId: string; token: string; account: SavingsAccount; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<{ date: string; amount: string; type: Exclude<SavingsTransactionType, 'InitialDeposit'>; description: string }>({ date: todayIso, amount: '', type: 'Deposit', description: '' })
  const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('')
    try { await api.createSavingsTransaction(householdId, account.id, { ...form, amount: Number(form.amount), description: form.description.trim() || null }, token); onSaved(); onClose() }
    catch (reason) { setError(errorMessage(reason, 'Não foi possível registar o movimento.')) } finally { setSaving(false) }
  }
  return <Modal title="Novo movimento" subtitle={`Registar um movimento em ${account.name}.`} onClose={onClose} locked={saving}><form className="modal-form asset-form" onSubmit={submit}><div className="input-pair"><label>Tipo<select value={form.type} onChange={e => setForm({ ...form, type: e.target.value as typeof form.type })}><option value="Deposit">Depósito</option><option value="Interest">Juros</option><option value="Withdrawal">Levantamento</option><option value="Fee">Comissão</option></select></label><label>Valor<input type="number" min="0.01" step="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="0,00" /></label></div><label>Data<input type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></label><label>Descrição <small>Opcional</small><input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Ex.: Reforço mensal" /></label><Feedback error={error} /><div className="asset-balance-note"><ShieldCheck /><span>Saldo atual: <strong>{euro.format(account.balance)}</strong>. Levantamentos e comissões não podem deixar o saldo negativo.</span></div><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancelar</button><button className="primary-button" disabled={saving}>{saving ? <LoaderCircle className="spin" /> : <Plus />} Registar</button></div></form></Modal>
}

export function SavingsPage({ householdId, token, readOnly }: { householdId: string; token: string; readOnly: boolean }) {
  const [accounts, setAccounts] = useState<SavingsAccount[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [includeInactive, setIncludeInactive] = useState(false)
  const [expandedId, setExpandedId] = useState<string>(); const [modal, setModal] = useState<SavingsModalKind>(); const [selected, setSelected] = useState<SavingsAccount>()
  async function load(signal?: AbortSignal) { setLoading(true); setError(''); try { setAccounts(await api.savingsAccounts(householdId, token, includeInactive, signal)) } catch (reason) { if (!signal?.aborted) setError(errorMessage(reason, 'Não foi possível carregar as contas poupança.')) } finally { if (!signal?.aborted) setLoading(false) } }
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort() }, [householdId, token, includeInactive])
  async function refreshAccount(accountId: string) { try { const updated = await api.savingsAccount(householdId, accountId, token); setAccounts(current => current.map(item => item.id === accountId ? updated : item)) } catch { await load() } }
  const totals = useMemo(() => ({ balance: accounts.reduce((sum, item) => sum + item.balance, 0), deposits: accounts.reduce((sum, item) => sum + item.totalDeposits + item.totalInterest, 0) }), [accounts])
  function open(kind: SavingsModalKind, account?: SavingsAccount) { setSelected(account); setModal(kind) }
  return <><div className="page-heading"><div><p className="section-kicker">PATRIMÓNIO</p><h1>Contas poupança</h1><p className="page-subtitle">Acompanha as tuas reservas, reforços, juros e levantamentos.</p></div>{!readOnly && <button className="primary-button" onClick={() => open('account')}><Plus /> Nova conta</button>}</div><div className="asset-summary"><div><span><PiggyBank /></span><div><small>SALDO POUPADO</small><strong>{loading ? '—' : euro.format(totals.balance)}</strong></div></div><div><span><TrendingUp /></span><div><small>ENTRADAS E JUROS</small><strong>{loading ? '—' : euro.format(totals.deposits)}</strong></div></div><div><span><Landmark /></span><div><small>CONTAS VISÍVEIS</small><strong>{accounts.length}</strong></div></div></div><Feedback error={error} /><section className="panel asset-panel"><header className="asset-panel-head"><div><h2>As tuas poupanças</h2><p>Os saldos são calculados a partir dos movimentos.</p></div><label className="compact-toggle"><input type="checkbox" checked={includeInactive} onChange={e => setIncludeInactive(e.target.checked)} /> Mostrar arquivadas</label></header>{loading ? <div className="asset-loading"><LoaderCircle className="spin" /> A carregar poupanças…</div> : accounts.length ? <div className="asset-list">{accounts.map(account => { const expanded = expandedId === account.id; return <article className={`asset-card ${!account.isActive ? 'inactive' : ''}`} key={account.id}><div className="asset-card-main"><span className="asset-icon savings"><PiggyBank /></span><div className="asset-identity"><div><strong>{account.name}</strong>{!account.isActive && <em>Arquivada</em>}</div><small>{account.institution || 'Sem instituição'}{account.description ? ` · ${account.description}` : ''}</small></div><div className="asset-metric"><small>SALDO</small><strong>{euro.format(account.balance)}</strong></div><div className="asset-card-actions">{!readOnly && <button title="Editar conta" aria-label={`Editar ${account.name}`} onClick={() => open('account', account)}><Pencil /></button>}{!readOnly && account.isActive && <button className="asset-add" onClick={() => open('transaction', account)}><Plus /> Movimento</button>}<button aria-expanded={expanded} aria-label={`${expanded ? 'Ocultar' : 'Ver'} movimentos`} onClick={() => setExpandedId(expanded ? undefined : account.id)}>{expanded ? <ChevronDown /> : <ChevronRight />}</button></div></div>{expanded && <div className="asset-details"><div className="asset-stats"><span><small>DEPÓSITOS</small><strong>{euro.format(account.totalDeposits)}</strong></span><span><small>JUROS</small><strong>{euro.format(account.totalInterest)}</strong></span><span><small>LEVANTAMENTOS</small><strong>{euro.format(account.totalWithdrawals)}</strong></span></div><div className="asset-history"><h3>Movimentos</h3>{account.transactions.length ? account.transactions.map(tx => <div key={tx.id}><span className={tx.balanceChange >= 0 ? 'positive' : 'negative'}>{tx.balanceChange >= 0 ? <ArrowUpRight /> : <ArrowDownRight />}</span><div><strong>{transactionLabels[tx.type]}</strong><small>{tx.description || 'Sem descrição'} · {formatDate(tx.date)}</small></div><strong className={tx.balanceChange >= 0 ? 'positive-text' : ''}>{tx.balanceChange >= 0 ? '+' : '−'} {euro.format(Math.abs(tx.balanceChange))}</strong></div>) : <p className="asset-inline-empty">Ainda não existem movimentos nesta conta.</p>}</div></div>}</article>})}</div> : <Empty>Cria a primeira conta para começares a acompanhar as tuas reservas.</Empty>}</section>{modal === 'account' && <SavingsAccountModal householdId={householdId} token={token} account={selected} onClose={() => { setModal(undefined); setSelected(undefined) }} onSaved={() => void load()} />}{modal === 'transaction' && selected && <SavingsTransactionModal householdId={householdId} token={token} account={selected} onClose={() => { setModal(undefined); setSelected(undefined) }} onSaved={() => void refreshAccount(selected.id)} />}</>
}

function LoanModal({ householdId, token, loan, recurring, linkedRecurringIds, onClose, onSaved }: { householdId: string; token: string; loan?: Loan; recurring: RecurringExpense[]; linkedRecurringIds: Set<string>; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: loan?.name || '', lender: loan?.lender || '', originalPrincipal: loan ? String(loan.originalPrincipal) : '', annualInterestRate: loan ? String(loan.annualInterestRate) : '', termMonths: loan ? String(loan.termMonths) : '', startDate: loan?.startDate?.slice(0, 10) || todayIso, recurringExpenseId: loan?.recurringExpenseId || '', status: loan?.status || 'Active' as LoanStatus })
  const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  const choices = recurring.filter(item => item.id === loan?.recurringExpenseId || !linkedRecurringIds.has(item.id))
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      if (loan) await api.updateLoan(householdId, loan.id, { name: form.name.trim(), lender: form.lender.trim() || null, recurringExpenseId: form.recurringExpenseId || null, status: form.status }, token)
      else await api.createLoan(householdId, { name: form.name.trim(), lender: form.lender.trim() || null, originalPrincipal: Number(form.originalPrincipal), annualInterestRate: Number(form.annualInterestRate), termMonths: Number(form.termMonths), startDate: form.startDate }, token)
      onSaved(); onClose()
    } catch (reason) { setError(errorMessage(reason, 'Não foi possível guardar o empréstimo.')) } finally { setSaving(false) }
  }
  return <Modal title={loan ? 'Editar empréstimo' : 'Novo empréstimo'} subtitle={loan ? 'Atualiza os dados, a ligação recorrente ou o estado.' : 'Regista as condições para acompanhares a dívida.'} onClose={onClose} locked={saving}><form className="modal-form asset-form" onSubmit={submit}><div className="input-pair"><label>Nome<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Crédito automóvel" /></label><label>Entidade credora<input value={form.lender} onChange={e => setForm({ ...form, lender: e.target.value })} placeholder="Banco" /></label></div>{!loan && <><div className="input-pair"><label>Capital inicial<input type="number" min="0.01" step="0.01" required value={form.originalPrincipal} onChange={e => setForm({ ...form, originalPrincipal: e.target.value })} placeholder="15000,00" /></label><label>Taxa anual (%)<input type="number" min="0" step="0.01" required value={form.annualInterestRate} onChange={e => setForm({ ...form, annualInterestRate: e.target.value })} placeholder="6,5" /></label></div><div className="input-pair"><label>Prazo (meses)<input type="number" min="1" step="1" required value={form.termMonths} onChange={e => setForm({ ...form, termMonths: e.target.value })} placeholder="60" /></label><label>Data de início<input type="date" required value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} /></label></div></>}{loan && <label>Estado<select value={form.status} onChange={e => setForm({ ...form, status: e.target.value as LoanStatus })}><option value="Active">Ativo</option><option value="Paid" disabled={loan.outstandingPrincipal > 0}>Liquidado</option><option value="Cancelled">Cancelado</option></select></label>}{loan && <><label>Despesa recorrente ligada <small>Opcional</small><select value={form.recurringExpenseId} onChange={e => setForm({ ...form, recurringExpenseId: e.target.value })}><option value="">Sem ligação</option>{choices.map(item => <option key={item.id} value={item.id}>{item.merchantName || item.description} · {euro.format(item.amount)}</option>)}</select></label><div className="asset-balance-note"><Repeat2 /><span>As próximas ocorrências registam a prestação automaticamente. Usa a sincronização para importar despesas anteriores.</span></div></>}<Feedback error={error} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancelar</button><button className="primary-button" disabled={saving}>{saving ? <LoaderCircle className="spin" /> : <Check />} Guardar</button></div></form></Modal>
}

export function RecurringLoanModal({ householdId, token, recurring, onClose }: {
  householdId: string; token: string; recurring: RecurringExpense; onClose: () => void
}) {
  const [loans, setLoans] = useState<Loan[]>()
  const [selection, setSelection] = useState<string>()
  const [retry, setRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const linked = loans?.find(loan => loan.recurringExpenseId === recurring.id)
  const choices = linked ? [linked] : (loans || []).filter(loan => loan.status === 'Active' && !loan.recurringExpenseId)
  const loanId = selection ?? linked?.id ?? ''

  useEffect(() => {
    const controller = new AbortController()
    api.loans(householdId, token, true, controller.signal)
      .then(items => { if (!controller.signal.aborted) setLoans(items) })
      .catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason, 'Não foi possível carregar os empréstimos.')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [householdId, token, retry])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const targetId = linked?.id ?? loanId
    if (saving || !targetId || loanId === linked?.id) return
    setSaving(true)
    setError('')
    try {
      const current = await api.loan(householdId, targetId, token)
      const changed = linked ? current.recurringExpenseId !== recurring.id
        : !!current.recurringExpenseId || current.status !== 'Active'
      if (changed) {
        setLoans(undefined); setSelection(undefined); setLoading(true); setRetry(value => value + 1)
        throw new Error('A associação foi alterada. Revê as opções e tenta novamente.')
      }
      await api.updateLoan(householdId, targetId, {
        name: current.name, lender: current.lender, status: current.status,
        recurringExpenseId: linked ? null : recurring.id,
      }, token)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível guardar a associação.')
    } finally { setSaving(false) }
  }

  return <Modal title="Associar empréstimo" subtitle={recurring.description} onClose={onClose} locked={saving}>
    <form className="modal-form asset-form" onSubmit={submit}>
      {loading ? <div className="asset-loading compact" role="status"><LoaderCircle className="spin" /> A carregar empréstimos…</div>
        : loans && <label>Empréstimo
          <select value={loanId} onChange={event => setSelection(event.target.value)}>
            <option value="">Sem associação</option>
            {choices.map(loan => <option value={loan.id} key={loan.id}>{loan.name}</option>)}
          </select>
        </label>}
      {!loading && loans && <div className="asset-balance-note">
        <Repeat2 /><span>{linked
          ? 'Para escolher outro empréstimo, guarda primeiro esta despesa sem associação.'
          : choices.length ? 'As próximas ocorrências registam a prestação no empréstimo escolhido. Podes sincronizar despesas anteriores na área Empréstimos.'
            : 'Cria um empréstimo ou liberta uma associação para ligar esta despesa.'}</span>
      </div>}
      <Feedback error={error} />
      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancelar</button>
        {!loading && !loans
          ? <button type="button" className="primary-button" onClick={() => { setError(''); setLoading(true); setRetry(value => value + 1) }}>Tentar novamente</button>
          : <button className="primary-button" disabled={loading || saving || loanId === (linked?.id ?? '')}>{saving ? <LoaderCircle className="spin" /> : <Check />} Guardar</button>}
      </div>
    </form>
  </Modal>
}

function LoanPaymentModal({ householdId, token, loan, onClose, onSaved }: { householdId: string; token: string; loan: Loan; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<{ date: string; amount: string; type: LoanPaymentType; description: string }>({ date: todayIso, amount: '', type: 'RegularPayment', description: '' })
  const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  async function submit(event: FormEvent) { event.preventDefault(); setSaving(true); setError(''); try { await api.createLoanPayment(householdId, loan.id, { ...form, amount: Number(form.amount), description: form.description.trim() || null }, token); onSaved(); onClose() } catch (reason) { setError(errorMessage(reason, 'Não foi possível registar o pagamento.')) } finally { setSaving(false) } }
  return <Modal title="Registar pagamento" subtitle={`Pagamento de ${loan.name}.`} onClose={onClose} locked={saving}><form className="modal-form asset-form" onSubmit={submit}><div className="input-pair"><label>Tipo<select value={form.type} onChange={e => setForm({ ...form, type: e.target.value as LoanPaymentType })}><option value="RegularPayment">Prestação regular</option><option value="ExtraAmortization">Amortização extraordinária</option><option value="Adjustment">Ajuste de capital</option></select></label><label>Valor<input type="number" min="0.01" step="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="0,00" /></label></div><label>Data<input type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></label><label>Descrição <small>Opcional</small><input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Prestação mensal" /></label><div className="asset-balance-note"><CircleDollarSign /><span>Capital em dívida: <strong>{euro.format(loan.outstandingPrincipal)}</strong>. Numa prestação regular, os juros são calculados primeiro.</span></div><Feedback error={error} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancelar</button><button className="primary-button" disabled={saving}>{saving ? <LoaderCircle className="spin" /> : <Plus />} Registar</button></div></form></Modal>
}

function LoanInterestSummary({ loan }: { loan: Loan }) {
  const formatEstimate = (amount: number) => Number.isFinite(amount) ? euro.format(amount) : '—'

  return <section className="loan-interest" aria-label="Juros do empréstimo">
    <h3>Juros do empréstimo</h3>
    <div className="asset-stats">
      <span><small>JUROS PAGOS REGISTADOS</small><strong>{euro.format(loan.totalInterestPaid)}</strong></span>
      <span><small>JUROS ACUMULADOS (EST.)</small><strong>{formatEstimate(loan.totalAccruedInterest)}</strong></span>
      <span><small>JUROS EM ABERTO (EST.)</small><strong>{formatEstimate(loan.outstandingInterest)}</strong></span>
    </div>
    <p>As estimativas são calculadas até hoje (hora de Lisboa). Os juros pagos incluem todos os pagamentos registados, mesmo os com data futura.</p>
  </section>
}

function PaymentPlan({ plan, loading }: { plan?: LoanPaymentPlan; loading: boolean }) {
  if (loading) return <div className="asset-loading compact"><LoaderCircle className="spin" /> A calcular plano…</div>
  if (!plan) return null
  return <div className="loan-plan"><div className="loan-plan-summary"><span><small>PRESTAÇÃO ESTIMADA</small><strong>{euro.format(plan.estimatedMonthlyPayment)}</strong></span><span><small>PRESTAÇÕES RESTANTES</small><strong>{plan.remainingPayments}</strong></span><span><small>JUROS PROJETADOS</small><strong>{euro.format(plan.totalProjectedInterest)}</strong></span></div>{plan.items.length > 0 && <div className="loan-plan-table"><div><strong>#</strong><strong>Vencimento</strong><strong>Prestação</strong><strong>Capital</strong><strong>Juros</strong><strong>Saldo final</strong></div>{plan.items.map(item => <div key={item.number}><span>{item.number}</span><span>{formatDate(item.dueDate)}</span><span>{euro.format(item.payment)}</span><span>{euro.format(item.principal)}</span><span>{euro.format(item.interest)}</span><strong>{euro.format(item.closingPrincipal)}</strong></div>)}</div>}</div>
}

export function LoansPage({ householdId, token, readOnly, recurring }: { householdId: string; token: string; readOnly: boolean; recurring: RecurringExpense[] }) {
  const [syncingId, setSyncingId] = useState<string>()
  const [syncFeedback, setSyncFeedback] = useState('')
  const [allLoans, setAllLoans] = useState<Loan[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [includeClosed, setIncludeClosed] = useState(false)
  const [expandedId, setExpandedId] = useState<string>(); const [selected, setSelected] = useState<Loan>(); const [modal, setModal] = useState<'loan' | 'payment'>(); const [plans, setPlans] = useState<Record<string, LoanPaymentPlan>>({}); const [planLoading, setPlanLoading] = useState<string>()
  async function load(signal?: AbortSignal) { setLoading(true); setError(''); try { setAllLoans(await api.loans(householdId, token, true, signal)) } catch (reason) { if (!signal?.aborted) setError(errorMessage(reason, 'Não foi possível carregar os empréstimos.')) } finally { if (!signal?.aborted) setLoading(false) } }
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort() }, [householdId, token])
  async function refreshLoan(id: string) { try { const updated = await api.loan(householdId, id, token); setAllLoans(current => current.map(item => item.id === id ? updated : item)); if (updated.status === 'Active') { const plan = await api.loanPaymentPlan(householdId, id, token); setPlans(current => ({ ...current, [id]: plan })) } } catch { await load() } }
  async function toggleDetails(loan: Loan) { if (expandedId === loan.id) { setExpandedId(undefined); return } setExpandedId(loan.id); if (loan.status !== 'Active' || plans[loan.id]) return; setPlanLoading(loan.id); try { const plan = await api.loanPaymentPlan(householdId, loan.id, token); setPlans(current => ({ ...current, [loan.id]: plan })) } catch (reason) { setError(errorMessage(reason, 'Não foi possível gerar o plano de pagamentos.')) } finally { setPlanLoading(undefined) } }
  async function syncPayments(loan: Loan) {
    if (syncingId) return
    setSyncingId(loan.id)
    setError('')
    setSyncFeedback('')
    try {
      const result = await api.syncLoanPayments(householdId, loan.id, token)
      setSyncFeedback(result.createdCount === 0 ? 'Não há pagamentos por sincronizar.'
        : result.createdCount === 1 ? '1 pagamento sincronizado.'
        : `${result.createdCount} pagamentos sincronizados.`)
      if (result.status === 'Paid') setIncludeClosed(true)
      const [detail, plan] = await Promise.allSettled([
        api.loan(householdId, loan.id, token),
        api.loanPaymentPlan(householdId, loan.id, token),
      ])
      if (detail.status === 'fulfilled') {
        setAllLoans(current => current.map(item => item.id === loan.id ? detail.value : item))
      }
      if (plan.status === 'fulfilled') {
        setPlans(current => ({ ...current, [loan.id]: plan.value }))
      } else {
        setPlans(current => {
          const next = { ...current }
          delete next[loan.id]
          return next
        })
      }
      if (detail.status === 'rejected' || plan.status === 'rejected') {
        setError('A sincronização terminou, mas não foi possível atualizar todos os dados. Tenta novamente para atualizar.')
      }
    } catch (reason) {
      setError(errorMessage(reason, 'Não foi possível sincronizar os pagamentos. Tenta novamente.'))
    } finally { setSyncingId(undefined) }
  }
  const loans = useMemo(() => includeClosed ? allLoans : allLoans.filter(item => item.status === 'Active'), [allLoans, includeClosed])
  const totals = useMemo(() => ({ outstanding: loans.reduce((sum, item) => sum + item.outstandingPrincipal, 0), paid: loans.reduce((sum, item) => sum + item.totalPrincipalPaid, 0), interest: loans.reduce((sum, item) => sum + item.totalInterestPaid, 0) }), [loans])
  const linkedRecurringIds = useMemo(() => new Set(allLoans.flatMap(item => item.recurringExpenseId ? [item.recurringExpenseId] : [])), [allLoans])
  function open(kind: 'loan' | 'payment', loan?: Loan) { setSelected(loan); setModal(kind) }
  return <><div className="page-heading"><div><p className="section-kicker">FINANCIAMENTO</p><h1>Empréstimos</h1><p className="page-subtitle">Controla capital, juros, prestações e amortizações.</p></div>{!readOnly && <button className="primary-button" onClick={() => open('loan')}><Plus /> Novo empréstimo</button>}</div><div className="asset-summary loans"><div><span><TrendingDown /></span><div><small>CAPITAL EM DÍVIDA</small><strong>{loading ? '—' : euro.format(totals.outstanding)}</strong></div></div><div><span><TrendingUp /></span><div><small>CAPITAL AMORTIZADO</small><strong>{loading ? '—' : euro.format(totals.paid)}</strong></div></div><div><span><CircleDollarSign /></span><div><small>JUROS PAGOS</small><strong>{loading ? '—' : euro.format(totals.interest)}</strong></div></div></div><Feedback error={error} /><Feedback success={syncFeedback} /><section className="panel asset-panel"><header className="asset-panel-head"><div><h2>Financiamentos</h2><p>O plano é recalculado depois de cada pagamento.</p></div><label className="compact-toggle"><input type="checkbox" checked={includeClosed} onChange={e => setIncludeClosed(e.target.checked)} /> Mostrar encerrados</label></header>{loading ? <div className="asset-loading"><LoaderCircle className="spin" /> A carregar empréstimos…</div> : loans.length ? <div className="asset-list">{loans.map(loan => { const expanded = expandedId === loan.id; const progress = loan.originalPrincipal ? Math.min(100, loan.totalPrincipalPaid / loan.originalPrincipal * 100) : 0; const recurringItem = recurring.find(item => item.id === loan.recurringExpenseId); return <article className={`asset-card loan ${loan.status.toLowerCase()}`} key={loan.id}><div className="asset-card-main"><span className="asset-icon loan"><Landmark /></span><div className="asset-identity"><div><strong>{loan.name}</strong><em className={`loan-status ${loan.status.toLowerCase()}`}>{statusLabels[loan.status]}</em></div><small>{loan.lender || 'Sem entidade'} · {loan.annualInterestRate}% TAN · {loan.termMonths} meses</small><div className="loan-progress"><i style={{ width: `${progress}%` }} /></div></div><div className="asset-metric"><small>EM DÍVIDA</small><strong>{euro.format(loan.outstandingPrincipal)}</strong><span>{progress.toFixed(0)}% amortizado</span></div><div className="asset-card-actions">{!readOnly && <button title="Editar empréstimo" aria-label={`Editar ${loan.name}`} onClick={() => open('loan', loan)}><Pencil /></button>}{!readOnly && loan.status === 'Active' && <button className="asset-add" onClick={() => open('payment', loan)}><Plus /> Pagamento</button>}<button aria-expanded={expanded} aria-label={`${expanded ? 'Ocultar' : 'Ver'} detalhes`} onClick={() => void toggleDetails(loan)}>{expanded ? <ChevronDown /> : <ChevronRight />}</button></div></div>{expanded && <div className="asset-details"><div className="asset-stats"><span><small>CAPITAL INICIAL</small><strong>{euro.format(loan.originalPrincipal)}</strong></span><span><small>CAPITAL AMORTIZADO</small><strong>{euro.format(loan.totalPrincipalPaid)}</strong></span><span><small>INÍCIO</small><strong>{formatDate(loan.startDate)}</strong></span></div><LoanInterestSummary loan={loan} />{recurringItem && <div className="linked-recurring"><Repeat2 /><span><small>DESPESA RECORRENTE LIGADA</small><strong>{recurringItem.merchantName || recurringItem.description} · {euro.format(recurringItem.amount)}</strong></span></div>}{!readOnly && !loan.recurringExpenseId && loan.status === 'Active' && <div className="loan-sync"><button type="button" className="secondary-button" onClick={() => open('loan', loan)}><Repeat2 size={16} /> Associar despesa recorrente</button></div>}{!readOnly && loan.recurringExpenseId && loan.status !== 'Cancelled' && <div className="loan-sync">
  <p>Importa despesas confirmadas desde {formatDate(loan.startDate)} até ontem. Cada despesa é contabilizada uma única vez.</p>
  <button type="button" className="secondary-button" disabled={!!syncingId || planLoading === loan.id} onClick={() => void syncPayments(loan)}>
    {syncingId === loan.id ? <LoaderCircle className="spin" size={16} /> : <Repeat2 size={16} />}
    {syncingId === loan.id ? 'A sincronizar…' : 'Sincronizar pagamentos'}
  </button>
</div>}{loan.status === 'Active' && <PaymentPlan plan={plans[loan.id]} loading={planLoading === loan.id} />}<div className="asset-history"><h3>Pagamentos registados</h3>{loan.payments.length ? loan.payments.map(payment => <div key={payment.id}><span className="payment"><ReceiptText /></span><div><strong>{paymentLabels[payment.type]}</strong><small>{payment.description || 'Sem descrição'} · {formatDate(payment.date)}{payment.expenseId ? ' · Gerado por despesa recorrente' : ''}</small></div><div className="payment-breakdown"><strong>{euro.format(payment.amount)}</strong><small>{euro.format(payment.principalAmount)} capital · {euro.format(payment.interestAmount)} juros</small></div></div>) : <p className="asset-inline-empty">Ainda não existem pagamentos registados.</p>}</div></div>}</article>})}</div> : <Empty>Regista o primeiro empréstimo para acompanhares capital e juros.</Empty>}</section>{modal === 'loan' && <LoanModal householdId={householdId} token={token} loan={selected} recurring={recurring} linkedRecurringIds={linkedRecurringIds} onClose={() => { setModal(undefined); setSelected(undefined) }} onSaved={() => void load()} />}{modal === 'payment' && selected && <LoanPaymentModal householdId={householdId} token={token} loan={selected} onClose={() => { setModal(undefined); setSelected(undefined) }} onSaved={() => void refreshLoan(selected.id)} />}</>
}
