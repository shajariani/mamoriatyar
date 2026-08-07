import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Truck, Users, ClipboardList, FileDown, Plus, Trash2, AlertTriangle, Award, Route as RouteIcon, Ban, CalendarOff, Loader2, Check, Copy, CalendarRange, Warehouse, UploadCloud, BarChart3, X } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { supabase, STATE_TABLE, STATE_ROW_ID } from "./supabaseClient";

// ---------- helpers ----------
const uid = () => Math.random().toString(36).slice(2, 10);
const todayStr = () => new Date().toISOString().slice(0, 10);
const monthKey = (d) => d.slice(0, 7);
const fmtFa = (dStr) => {
  try {
    return new Date(dStr + "T00:00:00").toLocaleDateString("fa-IR", { year: "numeric", month: "2-digit", day: "2-digit" });
  } catch { return dStr; }
};
const inRange = (dateStr, from, to) => dateStr >= from && dateStr <= to;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round1 = (n) => Math.round(n * 10) / 10;

const SUBITEM_MAX = 5;
const CATEGORY_MAX = 25;
const SCALE = CATEGORY_MAX / (4 * SUBITEM_MAX);
const TOTAL_MAX = 100;

const DEFAULT_CATEGORIES = [
  { name: "انضباط کاری", subItems: ["حضور به‌موقع", "رعایت برنامه کاری", "مسئولیت‌پذیری", "رعایت قوانین شرکت"] },
  { name: "تعامل و همکاری", subItems: ["رفتار با همکاران", "همکاری با واحدهای دیگر", "احترام در محیط کار", "پذیرش تذکر و اصلاح"] },
  { name: "دقت و کیفیت کار", subItems: ["دقت در تحویل کالا", "رعایت اسناد و فاکتورها", "مراقبت از دارو و شرایط نگهداری", "کاهش خطاهای کاری"] },
  { name: "رفتار حرفه‌ای", subItems: ["برخورد با مشتری و داروخانه‌ها", "ظاهر و آراستگی", "نحوه صحبت و ارتباط", "کنترل حاشیه‌ها و مسائل غیرکاری"] },
];

const PERSON_TYPE_LABEL = { driver: "راننده", distributor: "موزع", warehouse: "انباردار / کارگر لاین" };

const emptyState = () => ({
  drivers: [],
  distributors: [],
  warehouseWorkers: [],
  routes: [],
  assignments: [],
  evaluationForms: [],
  exceptions: [],
  unavailability: [],
  categories: DEFAULT_CATEGORIES.map((c) => ({ id: uid(), name: c.name, subItems: c.subItems.map((s) => ({ id: uid(), name: s })) })),
});

function useAppState() {
  const [state, setState] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase
          .from(STATE_TABLE)
          .select("data")
          .eq("id", STATE_ROW_ID)
          .maybeSingle();
        if (error) throw error;
        const parsed = data?.data || emptyState();
        setState({ ...emptyState(), ...parsed });
      } catch (e) {
        console.error("load error", e);
        setState(emptyState());
      }
      setLoaded(true);
    })();
  }, []);

  const persist = useCallback(async (next) => {
    setState(next);
    try {
      const { error } = await supabase
        .from(STATE_TABLE)
        .upsert({ id: STATE_ROW_ID, data: next, updated_at: new Date().toISOString() });
      if (error) throw error;
    } catch (e) {
      console.error("storage error", e);
    }
  }, []);

  return { state, setState: persist, loaded };
}

const Card = ({ children, className = "" }) => (
  <div className={`bg-white border border-slate-200 rounded-xl shadow-sm ${className}`}>{children}</div>
);

const Btn = ({ children, onClick, variant = "primary", className = "", disabled }) => {
  const styles = {
    primary: "bg-slate-900 text-white hover:bg-slate-800",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100",
    danger: "bg-rose-50 text-rose-600 hover:bg-rose-100",
    accent: "bg-amber-500 text-white hover:bg-amber-600",
  };
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

const Field = ({ label, children }) => (
  <label className="block">
    <span className="block text-xs font-medium text-slate-500 mb-1">{label}</span>
    {children}
  </label>
);

const inputCls = "w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400";

const TABS = [
  { id: "setup", label: "تنظیمات پایه", icon: Users },
  { id: "assign", label: "نوبت‌دهی فردا", icon: RouteIcon },
  { id: "weekly", label: "برنامه هفتگی", icon: CalendarRange },
  { id: "import", label: "ورود سابقه", icon: UploadCloud },
  { id: "eval", label: "ارزیابی پرسنل", icon: ClipboardList },
  { id: "stats", label: "آمار و نمودار", icon: BarChart3 },
  { id: "report", label: "گزارش چاپی", icon: FileDown },
];

export default function App() {
  const { state, setState, loaded } = useAppState();
  const [tab, setTab] = useState("assign");

  if (!loaded || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50" dir="rtl">
        <Loader2 className="animate-spin text-slate-400" size={28} />
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 font-sans text-slate-800 print:bg-white">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-area { display: block !important; }
        }
      `}</style>

      <header className="bg-slate-900 text-white no-print">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500 flex items-center justify-center shrink-0">
            <Truck size={18} className="text-slate-900" />
          </div>
          <div>
            <h1 className="font-bold text-base leading-tight">پنل مأموریت و ارزیابی</h1>
            <p className="text-xs text-slate-400">فقط برای دستگاه شما ذخیره می‌شود</p>
          </div>
        </div>
      </header>

      <nav className="max-w-4xl mx-auto px-2 pt-3 flex gap-1 overflow-x-auto no-print">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                active ? "bg-slate-900 text-white" : "bg-white text-slate-500 border border-slate-200"
              }`}
            >
              <Icon size={15} />
              {t.label}
            </button>
          );
        })}
      </nav>

      <main className="max-w-4xl mx-auto px-3 py-4 pb-16">
        {tab === "setup" && <SetupTab state={state} setState={setState} />}
        {tab === "assign" && <AssignTab state={state} setState={setState} />}
        {tab === "weekly" && <WeeklyTab state={state} setState={setState} />}
        {tab === "import" && <ImportTab state={state} setState={setState} />}
        {tab === "eval" && <EvalTab state={state} setState={setState} />}
        {tab === "stats" && <StatsTab state={state} />}
        {tab === "report" && <ReportTab state={state} />}
      </main>
    </div>
  );
}

function SetupTab({ state, setState }) {
  const [newDriver, setNewDriver] = useState("");
  const [newDist, setNewDist] = useState("");
  const [newWarehouse, setNewWarehouse] = useState("");
  const [newRoute, setNewRoute] = useState("");

  const addDriver = () => {
    if (!newDriver.trim()) return;
    setState({ ...state, drivers: [...state.drivers, { id: uid(), name: newDriver.trim(), vehicleStatus: "all", allowedRouteIds: [] }] });
    setNewDriver("");
  };
  const addDist = () => {
    if (!newDist.trim()) return;
    setState({ ...state, distributors: [...state.distributors, { id: uid(), name: newDist.trim() }] });
    setNewDist("");
  };
  const addWarehouse = () => {
    if (!newWarehouse.trim()) return;
    setState({ ...state, warehouseWorkers: [...state.warehouseWorkers, { id: uid(), name: newWarehouse.trim() }] });
    setNewWarehouse("");
  };
  const removePerson = (list, id) => setState({ ...state, [list]: state[list].filter((p) => p.id !== id) });
  const addRoute = () => {
    if (!newRoute.trim()) return;
    setState({ ...state, routes: [...state.routes, { id: uid(), name: newRoute.trim() }] });
    setNewRoute("");
  };
  const removeRoute = (id) => setState({ ...state, routes: state.routes.filter((r) => r.id !== id) });

  const updateDriver = (id, patch) => setState({ ...state, drivers: state.drivers.map((d) => (d.id === id ? { ...d, ...patch } : d)) });
  const toggleAllowedRoute = (driverId, routeId) => {
    const d = state.drivers.find((x) => x.id === driverId);
    const has = d.allowedRouteIds.includes(routeId);
    updateDriver(driverId, { allowedRouteIds: has ? d.allowedRouteIds.filter((r) => r !== routeId) : [...d.allowedRouteIds, routeId] });
  };

  const updateCategoryName = (catId, name) => setState({ ...state, categories: state.categories.map((c) => (c.id === catId ? { ...c, name } : c)) });
  const updateSubItemName = (catId, subId, name) =>
    setState({
      ...state,
      categories: state.categories.map((c) => (c.id === catId ? { ...c, subItems: c.subItems.map((s) => (s.id === subId ? { ...s, name } : s)) } : c)),
    });

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3">راننده‌ها و خودرو</h3>
        <div className="flex gap-2 mb-3">
          <input className={inputCls} placeholder="نام راننده..." value={newDriver} onChange={(e) => setNewDriver(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addDriver()} />
          <Btn onClick={addDriver}><Plus size={15} /></Btn>
        </div>
        <ul className="space-y-2">
          {state.drivers.map((d) => (
            <li key={d.id} className="bg-slate-50 rounded-lg px-3 py-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">{d.name}</span>
                <button onClick={() => removePerson("drivers", d.id)} className="text-slate-400 hover:text-rose-500"><Trash2 size={14} /></button>
              </div>
              <div className="flex gap-1.5 mb-2">
                {[
                  { v: "all", label: "بدون محدودیت" },
                  { v: "restricted", label: "فقط مسیرهای خاص" },
                  { v: "none", label: "بدون حق شهرستان" },
                ].map((opt) => (
                  <button
                    key={opt.v}
                    onClick={() => updateDriver(d.id, { vehicleStatus: opt.v })}
                    className={`text-[11px] px-2 py-1 rounded-full border ${d.vehicleStatus === opt.v ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-500 border-slate-200"}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {d.vehicleStatus === "restricted" && (
                <div className="flex flex-wrap gap-1.5">
                  {state.routes.map((r) => {
                    const on = d.allowedRouteIds.includes(r.id);
                    return (
                      <button key={r.id} onClick={() => toggleAllowedRoute(d.id, r.id)} className={`text-[11px] px-2 py-1 rounded-full border ${on ? "bg-emerald-500 text-white border-emerald-500" : "bg-white text-slate-400 border-slate-200"}`}>
                        {r.name}
                      </button>
                    );
                  })}
                  {state.routes.length === 0 && <span className="text-[11px] text-slate-400">اول مسیر اضافه کن</span>}
                </div>
              )}
            </li>
          ))}
          {state.drivers.length === 0 && <li className="text-xs text-slate-400 px-1">هنوز راننده‌ای اضافه نشده</li>}
        </ul>
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3">موزع‌ها</h3>
        <div className="flex gap-2 mb-3">
          <input className={inputCls} placeholder="نام موزع..." value={newDist} onChange={(e) => setNewDist(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addDist()} />
          <Btn onClick={addDist}><Plus size={15} /></Btn>
        </div>
        <ul className="space-y-1.5">
          {state.distributors.map((p) => (
            <li key={p.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2 text-sm">
              <span>{p.name}</span>
              <button onClick={() => removePerson("distributors", p.id)} className="text-slate-400 hover:text-rose-500"><Trash2 size={14} /></button>
            </li>
          ))}
          {state.distributors.length === 0 && <li className="text-xs text-slate-400 px-1">هنوز کسی اضافه نشده</li>}
        </ul>
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-1 flex items-center gap-1.5"><Warehouse size={15} className="text-slate-500" />انباردار / کارگر لاین</h3>
        <p className="text-xs text-slate-400 mb-3">مسئول چیدمان، تفکیک و آوردن دارو از لاین. این افراد در نوبت‌دهی مسیرها شرکت نمی‌کنند، فقط در تب ارزیابی دیده می‌شوند.</p>
        <div className="flex gap-2 mb-3">
          <input className={inputCls} placeholder="نام نیروی انبار... (۴ نفر)" value={newWarehouse} onChange={(e) => setNewWarehouse(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addWarehouse()} />
          <Btn onClick={addWarehouse}><Plus size={15} /></Btn>
        </div>
        <ul className="space-y-1.5">
          {state.warehouseWorkers.map((p) => (
            <li key={p.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2 text-sm">
              <span>{p.name}</span>
              <button onClick={() => removePerson("warehouseWorkers", p.id)} className="text-slate-400 hover:text-rose-500"><Trash2 size={14} /></button>
            </li>
          ))}
          {state.warehouseWorkers.length === 0 && <li className="text-xs text-slate-400 px-1">هنوز کسی اضافه نشده — ۴ نفر رو اضافه کن</li>}
        </ul>
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3">مسیرهای شهرستان</h3>
        <div className="flex gap-2 mb-3">
          <input className={inputCls} placeholder="نام مسیر..." value={newRoute} onChange={(e) => setNewRoute(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addRoute()} />
          <Btn onClick={addRoute}><Plus size={15} /></Btn>
        </div>
        <ul className="space-y-1.5">
          {state.routes.map((r) => (
            <li key={r.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2 text-sm">
              <span>{r.name}</span>
              <button onClick={() => removeRoute(r.id)} className="text-slate-400 hover:text-rose-500"><Trash2 size={14} /></button>
            </li>
          ))}
          {state.routes.length === 0 && <li className="text-xs text-slate-400 px-1">هنوز مسیری اضافه نشده</li>}
        </ul>
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-1">فرم ارزیابی: ۴ سرفصل × ۲۵ نمره = ۱۰۰</h3>
        <p className="text-xs text-slate-400 mb-3">هر سرفصل ۴ زیرمعیار دارد که هرکدام هنگام ارزیابی از ۰ تا ۵ نمره می‌گیرد و به‌صورت خودکار به مقیاس ۲۵ تبدیل می‌شود. نام‌ها قابل ویرایش‌اند.</p>
        <div className="space-y-4">
          {state.categories.map((c) => (
            <div key={c.id} className="bg-slate-50 rounded-lg p-3">
              <input className={`${inputCls} bg-white font-medium mb-2`} value={c.name} onChange={(e) => updateCategoryName(c.id, e.target.value)} />
              <div className="space-y-1.5">
                {c.subItems.map((s, i) => (
                  <div key={s.id} className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 shrink-0">{i + 1}.</span>
                    <input className={`${inputCls} bg-white text-xs`} value={s.name} onChange={(e) => updateSubItemName(c.id, s.id, e.target.value)} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <ExceptionsCard state={state} setState={setState} />
      <UnavailabilityCard state={state} setState={setState} allPeople={[...state.drivers.map((p) => ({ ...p, personType: "driver" })), ...state.distributors.map((p) => ({ ...p, personType: "distributor" }))]} />
    </div>
  );
}

function ExceptionsCard({ state, setState }) {
  const [driverId, setDriverId] = useState(state.drivers[0]?.id || "");
  const [distId, setDistId] = useState(state.distributors[0]?.id || "");
  useEffect(() => { if (!driverId && state.drivers[0]) setDriverId(state.drivers[0].id); }, [state.drivers]);
  useEffect(() => { if (!distId && state.distributors[0]) setDistId(state.distributors[0].id); }, [state.distributors]);

  const add = () => {
    if (!driverId || !distId) return;
    if (state.exceptions.some((e) => e.driverId === driverId && e.distributorId === distId)) return;
    setState({ ...state, exceptions: [...state.exceptions, { id: uid(), driverId, distributorId: distId }] });
  };
  const remove = (id) => setState({ ...state, exceptions: state.exceptions.filter((e) => e.id !== id) });

  return (
    <Card className="p-4">
      <h3 className="font-semibold text-sm mb-1 flex items-center gap-1.5"><Ban size={15} className="text-rose-500" />استثنا: این دو نفر نباید هم‌مسیر شوند</h3>
      <p className="text-xs text-slate-400 mb-3">در نوبت‌دهی، این جفت‌ها به‌عنوان ناسازگار علامت‌گذاری می‌شوند.</p>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <select className={inputCls} value={driverId} onChange={(e) => setDriverId(e.target.value)}>
          {state.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select className={inputCls} value={distId} onChange={(e) => setDistId(e.target.value)}>
          {state.distributors.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <Btn onClick={add} className="w-full mb-3">افزودن استثنا</Btn>
      <ul className="space-y-1.5">
        {state.exceptions.map((e) => {
          const d = state.drivers.find((x) => x.id === e.driverId)?.name || "—";
          const p = state.distributors.find((x) => x.id === e.distributorId)?.name || "—";
          return (
            <li key={e.id} className="flex items-center justify-between bg-rose-50 rounded-lg px-3 py-2 text-xs text-rose-700">
              <span>{d} × {p}</span>
              <button onClick={() => remove(e.id)} className="text-rose-400 hover:text-rose-600"><Trash2 size={14} /></button>
            </li>
          );
        })}
        {state.exceptions.length === 0 && <li className="text-xs text-slate-400 px-1">استثنایی ثبت نشده</li>}
      </ul>
    </Card>
  );
}

function UnavailabilityCard({ state, setState, allPeople }) {
  const [personId, setPersonId] = useState(allPeople[0]?.id || "");
  const [kind, setKind] = useState("leave");
  const [from, setFrom] = useState(todayStr());
  const [to, setTo] = useState(todayStr());
  const [reason, setReason] = useState("");
  useEffect(() => { if (!personId && allPeople[0]) setPersonId(allPeople[0].id); }, [allPeople]);

  const add = () => {
    if (!personId || !from || !to) return;
    const person = allPeople.find((p) => p.id === personId);
    setState({ ...state, unavailability: [...state.unavailability, { id: uid(), personId, personType: person.personType, from, to, reason: reason.trim(), kind }] });
    setReason("");
  };
  const remove = (id) => setState({ ...state, unavailability: state.unavailability.filter((u) => u.id !== id) });

  return (
    <Card className="p-4">
      <h3 className="font-semibold text-sm mb-1 flex items-center gap-1.5"><CalendarOff size={15} className="text-amber-500" />مرخصی / تنبیه راننده و موزع (بازه تاریخ)</h3>
      <p className="text-xs text-slate-400 mb-3">در این بازه، فرد به‌طور خودکار از نوبت‌دهی مسیر حذف می‌شود.</p>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <select className={inputCls} value={personId} onChange={(e) => setPersonId(e.target.value)}>
          {allPeople.map((p) => <option key={p.id} value={p.id}>{p.name} ({PERSON_TYPE_LABEL[p.personType]})</option>)}
        </select>
        <div className="flex gap-1.5">
          <button onClick={() => setKind("leave")} className={`flex-1 rounded-lg text-xs py-2 ${kind === "leave" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500"}`}>مرخصی</button>
          <button onClick={() => setKind("discipline")} className={`flex-1 rounded-lg text-xs py-2 ${kind === "discipline" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500"}`}>تنبیه</button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <Field label="از تاریخ"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="تا تاریخ"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <input className={`${inputCls} mb-3`} placeholder="توضیح (اختیاری)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <Btn onClick={add} className="w-full mb-3">ثبت بازه</Btn>
      <ul className="space-y-1.5">
        {state.unavailability.map((u) => {
          const p = allPeople.find((x) => x.id === u.personId)?.name || "—";
          return (
            <li key={u.id} className="flex items-center justify-between bg-amber-50 rounded-lg px-3 py-2 text-xs text-amber-700">
              <span>{p} — {u.kind === "leave" ? "مرخصی" : "تنبیه"} · {fmtFa(u.from)} تا {fmtFa(u.to)}{u.reason ? ` · ${u.reason}` : ""}</span>
              <button onClick={() => remove(u.id)} className="text-amber-500 hover:text-amber-700"><Trash2 size={14} /></button>
            </li>
          );
        })}
        {state.unavailability.length === 0 && <li className="text-xs text-slate-400 px-1">بازه‌ای ثبت نشده</li>}
      </ul>
    </Card>
  );
}

function isUnavailable(personId, date, unavailability) {
  return unavailability.some((u) => u.personId === personId && inRange(date, u.from, u.to));
}
function vehicleAllowsRoute(driver, routeId) {
  if (driver.vehicleStatus === "none") return false;
  if (driver.vehicleStatus === "restricted") return driver.allowedRouteIds.includes(routeId);
  return true;
}
function rankDrivers(state, routeId, date, monthK, assignmentsPool) {
  const eligible = state.drivers.filter((d) => vehicleAllowsRoute(d, routeId) && !isUnavailable(d.id, date, state.unavailability));
  const scored = eligible.map((p) => {
    const monthlyMissions = assignmentsPool.filter((a) => a.driverId === p.id && monthKey(a.date) === monthK).length;
    const routeVisits = assignmentsPool.filter((a) => a.driverId === p.id && a.routeId === routeId).length;
    return { p, monthlyMissions, routeVisits };
  });
  scored.sort((a, b) => a.monthlyMissions - b.monthlyMissions || a.routeVisits - b.routeVisits);
  return scored;
}
function rankDistributors(state, routeId, date, monthK, assignmentsPool) {
  const eligible = state.distributors.filter((p) => !isUnavailable(p.id, date, state.unavailability));
  const scored = eligible.map((p) => {
    const monthlyMissions = assignmentsPool.filter((a) => a.distributorId === p.id && monthKey(a.date) === monthK).length;
    const routeVisits = assignmentsPool.filter((a) => a.distributorId === p.id && a.routeId === routeId).length;
    return { p, monthlyMissions, routeVisits };
  });
  scored.sort((a, b) => a.monthlyMissions - b.monthlyMissions || a.routeVisits - b.routeVisits);
  return scored;
}

function AssignTab({ state, setState }) {
  const [date, setDate] = useState(todayStr());
  const [routeId, setRouteId] = useState(state.routes[0]?.id || "");
  const [candidates, setCandidates] = useState(null);
  const [chosenDriver, setChosenDriver] = useState(null);
  const [chosenDist, setChosenDist] = useState(null);

  useEffect(() => { if (!routeId && state.routes[0]) setRouteId(state.routes[0].id); }, [state.routes]);

  const monthK = monthKey(date);
  const routeName = state.routes.find((r) => r.id === routeId)?.name || "—";

  const compute = () => {
    if (!routeId) return;
    const drivers = rankDrivers(state, routeId, date, monthK, state.assignments).slice(0, 3);
    const dists = rankDistributors(state, routeId, date, monthK, state.assignments).slice(0, 3);
    setCandidates({ drivers, dists });
    setChosenDriver(drivers[0]?.p.id || null);
    setChosenDist(dists[0]?.p.id || null);
  };

  const isConflict = chosenDriver && chosenDist && state.exceptions.some((e) => e.driverId === chosenDriver && e.distributorId === chosenDist);

  const confirm = () => {
    setState({ ...state, assignments: [...state.assignments, { id: uid(), date, routeId, driverId: chosenDriver, distributorId: chosenDist }] });
    setCandidates(null); setChosenDriver(null); setChosenDist(null);
  };

  const recent = [...state.assignments].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);
  const missingData = state.drivers.length === 0 || state.distributors.length === 0 || state.routes.length === 0;

  const CandidateList = ({ title, list, chosen, setChosen }) => (
    <div className="bg-slate-50 rounded-lg p-3">
      <p className="text-xs text-slate-500 mb-2">{title}</p>
      {list.length === 0 && <p className="text-xs text-rose-500">هیچ فرد واجدی برای این مسیر/تاریخ موجود نیست.</p>}
      <div className="space-y-1.5">
        {list.map((c, i) => {
          const active = chosen === c.p.id;
          return (
            <button key={c.p.id} onClick={() => setChosen(c.p.id)} className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs border ${active ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"}`}>
              <span className="flex items-center gap-1.5">{active && <Check size={12} />}<span className="opacity-60">#{i + 1}</span> {c.p.name}</span>
              <span className={active ? "text-slate-300" : "text-slate-400"}>{c.monthlyMissions} ماه · {c.routeVisits} مسیر</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {missingData && (
        <Card className="p-3 bg-amber-50 border-amber-200 flex items-start gap-2">
          <AlertTriangle size={16} className="text-amber-500 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-700">قبل از نوبت‌دهی، از تب «تنظیمات پایه» راننده، موزع و مسیرها را اضافه کنید.</p>
        </Card>
      )}
      <Card className="p-4">
        <div className="grid grid-cols-2 gap-3 mb-3">
          <Field label="تاریخ مأموریت"><input type="date" className={inputCls} value={date} onChange={(e) => { setDate(e.target.value); setCandidates(null); }} /></Field>
          <Field label="مسیر شهرستان">
            <select className={inputCls} value={routeId} onChange={(e) => { setRouteId(e.target.value); setCandidates(null); }}>
              {state.routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
        </div>
        <Btn onClick={compute} disabled={!routeId} className="w-full">تعیین نوبت</Btn>
      </Card>

      {candidates && (
        <Card className="p-4 border-slate-900/10">
          <p className="text-xs text-slate-400 mb-2">مسیر «{routeName}» — {fmtFa(date)} · تا ۳ اولویت بعدی نمایش داده شده</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <CandidateList title="راننده" list={candidates.drivers} chosen={chosenDriver} setChosen={setChosenDriver} />
            <CandidateList title="موزع" list={candidates.dists} chosen={chosenDist} setChosen={setChosenDist} />
          </div>
          {isConflict && (
            <div className="flex items-center gap-2 bg-rose-50 text-rose-600 text-xs rounded-lg px-3 py-2 mb-3">
              <Ban size={14} /> این دو نفر استثنا هستند و نباید هم‌مسیر شوند — ترکیب دیگری انتخاب کنید یا آگاهانه ادامه دهید.
            </div>
          )}
          <Btn onClick={confirm} variant={isConflict ? "danger" : "accent"} disabled={!chosenDriver || !chosenDist} className="w-full">
            {isConflict ? "با وجود تداخل، ثبت شود" : "ثبت این نوبت"}
          </Btn>
        </Card>
      )}

      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3">آخرین نوبت‌های ثبت‌شده</h3>
        <ul className="space-y-1.5">
          {recent.map((a) => {
            const r = state.routes.find((x) => x.id === a.routeId)?.name || "—";
            const d = state.drivers.find((x) => x.id === a.driverId)?.name || "—";
            const dist = state.distributors.find((x) => x.id === a.distributorId)?.name || "—";
            return (
              <li key={a.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2 text-xs">
                <span className="text-slate-400">{fmtFa(a.date)}</span><span>{r}</span><span>{d} / {dist}</span>
              </li>
            );
          })}
          {recent.length === 0 && <li className="text-xs text-slate-400 px-1">هنوز نوبتی ثبت نشده</li>}
        </ul>
      </Card>
    </div>
  );
}

function WeeklyTab({ state, setState }) {
  const [rows, setRows] = useState([]);
  const [date, setDate] = useState(todayStr());
  const [routeId, setRouteId] = useState(state.routes[0]?.id || "");
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => { if (!routeId && state.routes[0]) setRouteId(state.routes[0].id); }, [state.routes]);

  const addRow = () => {
    if (!routeId) return;
    setRows([...rows, { id: uid(), date, routeId, driverId: null, distributorId: null }]);
  };
  const removeRow = (id) => setRows(rows.filter((r) => r.id !== id));

  const generate = () => {
    const pool = [...state.assignments];
    const next = rows
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((row) => {
        const dRank = rankDrivers(state, row.routeId, row.date, monthKey(row.date), pool);
        const pRank = rankDistributors(state, row.routeId, row.date, monthKey(row.date), pool);
        const driverId = dRank[0]?.p.id || null;
        const distributorId = pRank[0]?.p.id || null;
        pool.push({ id: uid(), date: row.date, routeId: row.routeId, driverId, distributorId });
        return { ...row, driverId, distributorId };
      });
    setRows(next);
  };

  const eligibleDriversFor = (routeId2, date2) =>
    rankDrivers(state, routeId2, date2, monthKey(date2), state.assignments).map((s) => s.p);

  const updateRow = (id, patch) => setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const saveWeek = () => {
    const ready = rows.filter((r) => r.driverId && r.distributorId);
    if (ready.length === 0) return;
    setState({ ...state, assignments: [...state.assignments, ...ready.map((r) => ({ id: uid(), date: r.date, routeId: r.routeId, driverId: r.driverId, distributorId: r.distributorId }))] });
    setRows([]);
    setCopyStatus("");
  };

  const tableText = useMemo(() => {
    return rows
      .map((r) => {
        const rn = state.routes.find((x) => x.id === r.routeId)?.name || "—";
        const dn = state.drivers.find((x) => x.id === r.driverId)?.name || "—";
        const pn = state.distributors.find((x) => x.id === r.distributorId)?.name || "—";
        return `${fmtFa(r.date)} | ${rn} | راننده: ${dn} | موزع: ${pn}`;
      })
      .join("\n");
  }, [rows, state.routes, state.drivers, state.distributors]);

  const doCopy = async () => {
    try {
      await navigator.clipboard.writeText(tableText);
      setCopyStatus("در کلیپ‌بورد کپی شد ✓");
    } catch {
      setCopyStatus("کپی خودکار کار نکرد — متن زیر را دستی انتخاب و کپی کن.");
    }
  };

  const missingData = state.drivers.length === 0 || state.distributors.length === 0 || state.routes.length === 0;

  return (
    <div className="space-y-4">
      {missingData && (
        <Card className="p-3 bg-amber-50 border-amber-200 flex items-start gap-2">
          <AlertTriangle size={16} className="text-amber-500 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-700">اول از تب «تنظیمات پایه» راننده، موزع و مسیرها را اضافه کن.</p>
        </Card>
      )}

      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3">برنامه هفته را بساز</h3>
        <p className="text-xs text-slate-400 mb-3">برای هر روزی که مسیری اجرا می‌شود، یک ردیف اضافه کن (می‌تونی چند مسیر در یک روز هم اضافه کنی).</p>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <Field label="تاریخ"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="مسیر">
            <select className={inputCls} value={routeId} onChange={(e) => setRouteId(e.target.value)}>
              {state.routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
        </div>
        <Btn onClick={addRow} disabled={!routeId} className="w-full">افزودن به برنامه هفته</Btn>
      </Card>

      {rows.length > 0 && (
        <>
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-sm">ردیف‌های هفته ({rows.length})</h3>
              <Btn onClick={generate} variant="accent">تولید پیشنهاد خودکار</Btn>
            </div>
            <div className="space-y-2">
              {rows.map((r) => {
                const rn = state.routes.find((x) => x.id === r.routeId)?.name || "—";
                const dOptions = eligibleDriversFor(r.routeId, r.date);
                const pOptions = rankDistributors(state, r.routeId, r.date, monthKey(r.date), state.assignments).map((s) => s.p);
                const conflict = r.driverId && r.distributorId && state.exceptions.some((e) => e.driverId === r.driverId && e.distributorId === r.distributorId);
                return (
                  <div key={r.id} className="bg-slate-50 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-slate-500">{fmtFa(r.date)} · {rn}</span>
                      <button onClick={() => removeRow(r.id)} className="text-slate-400 hover:text-rose-500"><Trash2 size={14} /></button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select className={inputCls} value={r.driverId || ""} onChange={(e) => updateRow(r.id, { driverId: e.target.value || null })}>
                        <option value="">— راننده —</option>
                        {dOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                      <select className={inputCls} value={r.distributorId || ""} onChange={(e) => updateRow(r.id, { distributorId: e.target.value || null })}>
                        <option value="">— موزع —</option>
                        {pOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </div>
                    {conflict && <p className="text-[11px] text-rose-600 mt-1.5 flex items-center gap-1"><Ban size={11} /> این دو نفر استثنا هستند</p>}
                  </div>
                );
              })}
            </div>
            <Btn onClick={saveWeek} className="w-full mt-3">ذخیره برنامه هفته در نوبت‌های رسمی</Btn>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-sm">خروجی برای اشتراک‌گذاری</h3>
              <div className="flex gap-2">
                <Btn onClick={doCopy} variant="ghost"><Copy size={14} className="inline ml-1" />کپی</Btn>
                <Btn onClick={() => window.print()} variant="accent"><FileDown size={14} className="inline ml-1" />چاپ/PDF</Btn>
              </div>
            </div>
            {copyStatus && <p className="text-xs text-slate-500 mb-2">{copyStatus}</p>}
            <textarea readOnly className={`${inputCls} print-area`} rows={Math.max(4, rows.length + 1)} value={tableText} />
          </Card>
        </>
      )}
    </div>
  );
}

// ---------- Import past missions ----------
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseImportText(text, state) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  return lines.map((line, idx) => {
    const parts = line.split(/\t|,/).map((p) => p.trim()).filter((p, i, arr) => !(p === "" && arr.length > 4));
    const [dateRaw, routeName, driverName, distName] = parts;
    const row = { key: idx + "-" + line, raw: line, date: dateRaw, routeName, driverName, distName, errors: [] };
    if (!dateRaw || !DATE_RE.test(dateRaw)) row.errors.push("تاریخ نامعتبر (باید YYYY-MM-DD باشد)");
    if (!routeName) row.errors.push("مسیر خالی است");
    if (!driverName) row.errors.push("راننده خالی است");
    if (!distName) row.errors.push("موزع خالی است");
    row.routeExists = !!state.routes.find((r) => r.name === routeName);
    row.driverExists = !!state.drivers.find((d) => d.name === driverName);
    row.distExists = !!state.distributors.find((p) => p.name === distName);
    return row;
  });
}

function ImportTab({ state, setState }) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState(null);
  const [result, setResult] = useState("");

  const preview = () => {
    setRows(parseImportText(text, state));
    setResult("");
  };
  const removeRow = (key) => setRows(rows.filter((r) => r.key !== key));

  const confirmImport = () => {
    const valid = rows.filter((r) => r.errors.length === 0);
    if (valid.length === 0) return;
    let routes = [...state.routes];
    let drivers = [...state.drivers];
    let distributors = [...state.distributors];
    const newAssignments = [];
    valid.forEach((r) => {
      let route = routes.find((x) => x.name === r.routeName);
      if (!route) { route = { id: uid(), name: r.routeName }; routes = [...routes, route]; }
      let driver = drivers.find((x) => x.name === r.driverName);
      if (!driver) { driver = { id: uid(), name: r.driverName, vehicleStatus: "all", allowedRouteIds: [] }; drivers = [...drivers, driver]; }
      let dist = distributors.find((x) => x.name === r.distName);
      if (!dist) { dist = { id: uid(), name: r.distName }; distributors = [...distributors, dist]; }
      newAssignments.push({ id: uid(), date: r.date, routeId: route.id, driverId: driver.id, distributorId: dist.id });
    });
    setState({ ...state, routes, drivers, distributors, assignments: [...state.assignments, ...newAssignments] });
    setResult(`${valid.length} مأموریت با موفقیت وارد شد${rows.length - valid.length > 0 ? ` (${rows.length - valid.length} ردیف دارای خطا نادیده گرفته شد)` : ""}.`);
    setRows(null);
    setText("");
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-1">ورود سابقه مأموریت‌های ماه گذشته</h3>
        <p className="text-xs text-slate-400 mb-3">
          هر خط = یک مأموریت، به این ترتیب با کاما یا تب جدا کن: <br />
          <span className="text-slate-600 font-mono">تاریخ (YYYY-MM-DD), نام مسیر, نام راننده, نام موزع</span>
          <br />مثال: <span className="text-slate-600 font-mono">2026-07-05, بندرعباس, رضا احمدی, علی محمدی</span>
          <br />اگر نام مسیر/راننده/موزع در سیستم نباشد، خودش ساخته می‌شود.
        </p>
        <textarea
          className={`${inputCls} font-mono`}
          rows={8}
          placeholder={"2026-07-01, یاسوج, ...\n2026-07-02, بوشهر, ..."}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Btn onClick={preview} disabled={!text.trim()} className="w-full mt-3">پیش‌نمایش</Btn>
        {result && <p className="text-xs text-emerald-600 mt-2">{result}</p>}
      </Card>

      {rows && (
        <Card className="p-4">
          <h3 className="font-semibold text-sm mb-3">پیش‌نمایش ({rows.length} ردیف)</h3>
          <div className="space-y-1.5 mb-3">
            {rows.map((r) => (
              <div key={r.key} className={`rounded-lg px-3 py-2 text-xs flex items-start justify-between gap-2 ${r.errors.length ? "bg-rose-50" : "bg-slate-50"}`}>
                <div>
                  <p className={r.errors.length ? "text-rose-700" : "text-slate-700"}>
                    {r.date || "—"} · {r.routeName || "—"}{!r.routeExists && !r.errors.length && <span className="text-amber-600"> (مسیر جدید)</span>} ·{" "}
                    {r.driverName || "—"}{!r.driverExists && !r.errors.length && <span className="text-amber-600"> (راننده جدید)</span>} ·{" "}
                    {r.distName || "—"}{!r.distExists && !r.errors.length && <span className="text-amber-600"> (موزع جدید)</span>}
                  </p>
                  {r.errors.length > 0 && <p className="text-rose-500 mt-0.5">{r.errors.join(" · ")}</p>}
                </div>
                <button onClick={() => removeRow(r.key)} className="text-slate-400 hover:text-rose-500 shrink-0"><X size={14} /></button>
              </div>
            ))}
          </div>
          <Btn onClick={confirmImport} variant="accent" disabled={rows.every((r) => r.errors.length > 0)} className="w-full">
            تأیید و افزودن {rows.filter((r) => r.errors.length === 0).length} مأموریت به سابقه
          </Btn>
        </Card>
      )}
    </div>
  );
}

// ---------- Stats & chart ----------
const CHART_COLORS = ["#0f172a", "#f59e0b", "#10b981", "#3b82f6", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316", "#6366f1"];

function StatsTab({ state }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filtered = state.assignments.filter((a) => (!from || a.date >= from) && (!to || a.date <= to));

  const people = [
    ...state.drivers.map((p) => ({ ...p, personType: "driver" })),
    ...state.distributors.map((p) => ({ ...p, personType: "distributor" })),
  ];

  const data = people
    .map((p) => {
      const row = { name: p.name, type: PERSON_TYPE_LABEL[p.personType], total: 0 };
      state.routes.forEach((r) => {
        const count = filtered.filter((a) => (a.driverId === p.id || a.distributorId === p.id) && a.routeId === r.id).length;
        if (count > 0) row[r.name] = count;
        row.total += count;
      });
      return row;
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total);

  const routesUsed = state.routes.filter((r) => data.some((d) => d[r.name]));

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3">بازه زمانی گزارش</h3>
        <div className="grid grid-cols-2 gap-2">
          <Field label="از تاریخ"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="تا تاریخ"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        <p className="text-xs text-slate-400 mt-2">خالی بگذار برای نمایش همه‌ی سابقه.</p>
      </Card>

      <Card className="p-4">
        <div className="flex items-center justify-between mb-4 no-print">
          <h3 className="font-semibold text-sm">تعداد مأموریت‌ها به تفکیک مسیر</h3>
          <Btn onClick={() => window.print()} variant="accent"><FileDown size={14} className="inline ml-1" />چاپ/PDF</Btn>
        </div>
        <div className="print-area">
          <h2 className="text-center font-bold text-base mb-1">آمار مأموریت‌های پرسنل توزیع</h2>
          <p className="text-center text-xs text-slate-500 mb-4">
            {from ? fmtFa(from) : "ابتدای سابقه"} تا {to ? fmtFa(to) : "امروز"}
          </p>
          {data.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">داده‌ای برای این بازه موجود نیست.</p>
          ) : (
            <div style={{ width: "100%", height: Math.max(280, data.length * 44) }}>
              <ResponsiveContainer>
                <BarChart data={data} layout="vertical" margin={{ top: 10, right: 24, left: 10, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ direction: "rtl", fontSize: 12, borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {routesUsed.map((r, i) => (
                    <Bar key={r.id} dataKey={r.name} stackId="a" fill={CHART_COLORS[i % CHART_COLORS.length]} radius={i === routesUsed.length - 1 ? [0, 4, 4, 0] : 0} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {data.length > 0 && (
            <table className="w-full text-xs border-collapse mt-6">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="text-right py-1.5 font-medium">نام</th>
                  <th className="text-right py-1.5 font-medium">سمت</th>
                  <th className="text-left py-1.5 font-medium">جمع مأموریت</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.name} className="border-b border-slate-100">
                    <td className="py-1.5">{d.name}</td>
                    <td className="py-1.5 text-slate-500">{d.type}</td>
                    <td className="py-1.5 text-left font-medium">{d.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}

function scoreEvaluationForm(form, categories) {
  const cats = categories.map((c) => {
    const rawSum = c.subItems.reduce((s, si) => s + clamp(Number(form.subScores?.[si.id]) || 0, 0, SUBITEM_MAX), 0);
    return { id: c.id, name: c.name, rawSum, score: round1(rawSum * SCALE) };
  });
  const total = round1(cats.reduce((s, c) => s + c.score, 0));
  return { cats, total };
}
function latestFormFor(state, personId) {
  const forms = state.evaluationForms.filter((f) => f.personId === personId).sort((a, b) => (a.date < b.date ? 1 : -1));
  return forms[0] || null;
}

function EvalTab({ state, setState }) {
  const allPeople = useMemo(() => ([
    ...state.drivers.map((p) => ({ ...p, personType: "driver" })),
    ...state.distributors.map((p) => ({ ...p, personType: "distributor" })),
    ...state.warehouseWorkers.map((p) => ({ ...p, personType: "warehouse" })),
  ]), [state.drivers, state.distributors, state.warehouseWorkers]);

  const [personId, setPersonId] = useState(allPeople[0]?.id || "");
  const [date, setDate] = useState(todayStr());
  const [evaluator, setEvaluator] = useState("");
  const [subScores, setSubScores] = useState({});
  const [notes, setNotes] = useState("");

  useEffect(() => { if (!personId && allPeople[0]) setPersonId(allPeople[0].id); }, [allPeople]);

  const draftScore = scoreEvaluationForm({ subScores }, state.categories);
  const filledCount = Object.values(subScores).filter((v) => v !== undefined && v !== null && v !== "").length;
  const totalSubItems = state.categories.reduce((s, c) => s + c.subItems.length, 0);

  const setSub = (subId, val) => setSubScores({ ...subScores, [subId]: val });

  const submit = () => {
    if (!personId || !evaluator.trim()) return;
    const person = allPeople.find((p) => p.id === personId);
    const form = { id: uid(), personId, personType: person.personType, date, evaluator: evaluator.trim(), subScores, notes: notes.trim() };
    setState({ ...state, evaluationForms: [...state.evaluationForms, form] });
    setSubScores({}); setNotes("");
  };
  const removeForm = (id) => setState({ ...state, evaluationForms: state.evaluationForms.filter((f) => f.id !== id) });

  const recentForms = [...state.evaluationForms].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);

  if (allPeople.length === 0) {
    return (
      <Card className="p-4 bg-amber-50 border-amber-200 flex items-start gap-2">
        <AlertTriangle size={16} className="text-amber-500 mt-0.5 shrink-0" />
        <p className="text-xs text-amber-700">اول از تب «تنظیمات پایه» راننده، موزع یا انباردار اضافه کنید.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3">فرم ارزیابی جدید</h3>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <Field label="پرسنل">
            <select className={inputCls} value={personId} onChange={(e) => setPersonId(e.target.value)}>
              {allPeople.map((p) => <option key={p.id} value={p.id}>{p.name} ({PERSON_TYPE_LABEL[p.personType]})</option>)}
            </select>
          </Field>
          <Field label="تاریخ ارزیابی"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <Field label="ارزیاب (نام سرپرست ارزیابی‌کننده)">
          <input className={inputCls} value={evaluator} onChange={(e) => setEvaluator(e.target.value)} placeholder="نام و نام خانوادگی ارزیاب" />
        </Field>

        <div className="mt-4 space-y-4">
          {state.categories.map((c) => {
            const catRaw = c.subItems.reduce((s, si) => s + clamp(Number(subScores[si.id]) || 0, 0, SUBITEM_MAX), 0);
            const catScore = round1(catRaw * SCALE);
            return (
              <div key={c.id} className="bg-slate-50 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">{c.name}</span>
                  <span className="text-xs text-slate-500">{catScore} / {CATEGORY_MAX}</span>
                </div>
                <div className="space-y-2">
                  {c.subItems.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-600 flex-1">{s.name}</span>
                      <div className="flex gap-1 shrink-0">
                        {[0, 1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            onClick={() => setSub(s.id, n)}
                            className={`w-6 h-6 rounded text-[11px] flex items-center justify-center border ${Number(subScores[s.id]) === n ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-400 border-slate-200"}`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          <Field label="توضیحات / مستندات کلی (اختیاری)">
            <textarea className={inputCls} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>

        <div className="flex items-center justify-between mt-4 mb-2">
          <span className="text-xs text-slate-400">{filledCount} از {totalSubItems} زیرمعیار نمره‌گذاری شده</span>
          <span className="font-bold text-sm">جمع: {draftScore.total} / {TOTAL_MAX}</span>
        </div>
        <Btn onClick={submit} disabled={!evaluator.trim()} className="w-full">ثبت فرم ارزیابی</Btn>
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3">آخرین امتیاز هر نفر</h3>
        <ul className="space-y-2">
          {allPeople.map((p) => {
            const last = latestFormFor(state, p.id);
            if (!last) {
              return (
                <li key={p.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2 text-xs">
                  <span>{p.name} <span className="text-slate-400">({PERSON_TYPE_LABEL[p.personType]})</span></span>
                  <span className="text-slate-400">هنوز ارزیابی نشده</span>
                </li>
              );
            }
            const { total } = scoreEvaluationForm(last, state.categories);
            return (
              <li key={p.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2 text-xs">
                <span>{p.name} <span className="text-slate-400">({PERSON_TYPE_LABEL[p.personType]})</span></span>
                <span className={`font-semibold ${total < 60 ? "text-rose-600" : total < 85 ? "text-amber-600" : "text-emerald-600"}`}>{total} / ۱۰۰ · {fmtFa(last.date)}</span>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="p-4">
        <h3 className="font-semibold text-sm mb-3">تاریخچه فرم‌های ارزیابی</h3>
        <ul className="space-y-1.5">
          {recentForms.map((f) => {
            const person = allPeople.find((p) => p.id === f.personId);
            const { total } = scoreEvaluationForm(f, state.categories);
            return (
              <li key={f.id} className="flex items-start justify-between bg-slate-50 rounded-lg px-3 py-2 text-xs gap-2">
                <div>
                  <p className="font-medium text-slate-700">{person?.name || "—"} — {total}/۱۰۰</p>
                  <p className="text-slate-400">{fmtFa(f.date)} · ارزیاب: {f.evaluator}{f.notes ? ` · ${f.notes}` : ""}</p>
                </div>
                <button onClick={() => removeForm(f.id)} className="text-slate-400 hover:text-rose-500 shrink-0"><Trash2 size={14} /></button>
              </li>
            );
          })}
          {recentForms.length === 0 && <li className="text-xs text-slate-400 px-1">هنوز فرمی ثبت نشده</li>}
        </ul>
      </Card>
    </div>
  );
}

function ReportTab({ state }) {
  const allPeople = useMemo(() => ([
    ...state.drivers.map((p) => ({ ...p, personType: "driver" })),
    ...state.distributors.map((p) => ({ ...p, personType: "distributor" })),
    ...state.warehouseWorkers.map((p) => ({ ...p, personType: "warehouse" })),
  ]), [state.drivers, state.distributors, state.warehouseWorkers]);

  const rows = useMemo(() => allPeople.map((p) => {
    const forms = state.evaluationForms.filter((f) => f.personId === p.id).sort((a, b) => (a.date < b.date ? -1 : 1));
    const missions = state.assignments.filter((a) => a.driverId === p.id || a.distributorId === p.id).length;
    return { person: p, forms, missions };
  }), [allPeople, state.evaluationForms, state.assignments]);

  return (
    <div>
      <div className="no-print mb-4 flex items-center justify-between">
        <p className="text-xs text-slate-400">روی «چاپ» بزن و در پنجره چاپ «Save as PDF» را انتخاب کن.</p>
        <Btn onClick={() => window.print()} variant="accent"><FileDown size={15} className="inline ml-1" />چاپ / PDF</Btn>
      </div>

      <div className="print-area">
        <div className="mb-6 text-center border-b border-slate-200 pb-4">
          <h1 className="text-lg font-bold">گزارش عملکرد و ارزیابی پرسنل</h1>
          <p className="text-xs text-slate-500 mt-1">تاریخ تهیه گزارش: {fmtFa(todayStr())}</p>
        </div>

        {rows.length === 0 && <p className="text-sm text-slate-400 text-center">داده‌ای برای گزارش موجود نیست.</p>}

        {rows.map(({ person, forms, missions }) => (
          <div key={person.id} className="mb-8 break-inside-avoid">
            <div className="flex items-center justify-between bg-slate-100 rounded-lg px-3 py-2 mb-2">
              <h2 className="font-semibold text-sm">{person.name} <span className="text-xs text-slate-500">({PERSON_TYPE_LABEL[person.personType]})</span></h2>
              {person.personType !== "warehouse" && <span className="text-xs text-slate-600">{missions} مأموریت</span>}
            </div>

            {forms.length === 0 ? (
              <p className="text-xs text-slate-400 px-2">هنوز فرم ارزیابی‌ای برای این فرد ثبت نشده.</p>
            ) : (
              forms.map((f) => {
                const { cats, total } = scoreEvaluationForm(f, state.categories);
                return (
                  <div key={f.id} className="mb-4 border border-slate-200 rounded-lg p-3">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                      <span>تاریخ ارزیابی: {fmtFa(f.date)} · ارزیاب: {f.evaluator}</span>
                      <span className={`font-bold ${total < 60 ? "text-rose-600" : total < 85 ? "text-amber-600" : "text-emerald-600"}`}>{total} / ۱۰۰</span>
                    </div>
                    <table className="w-full text-xs border-collapse mb-1">
                      <tbody>
                        {cats.map((c) => (
                          <tr key={c.id} className="border-b border-slate-100">
                            <td className="py-1">{c.name}</td>
                            <td className="py-1 text-left w-20">{c.score} / {CATEGORY_MAX}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {f.notes && <p className="text-xs text-slate-500 mt-1">توضیحات: {f.notes}</p>}
                  </div>
                );
              })
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
