import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import ProfileImage from "../components/ProfileImages";
import { fetchCollections } from "../data/collections";
import { fetchMyProfile, saveMyProfile } from "../data/profiles";
import { categoryOf, getCategory, isGeneral } from "../lib/categories";
import { normalizeText } from "../lib/text";
import {
  COLLECTION_TYPES,
  MAX_BIO,
  MAX_CUSTOM,
  MAX_SHOWCASES,
  SHOWCASE_TYPES,
  STAT_KEYS,
  defaultSettings,
  newShowcase,
  normalizeSettings,
  validateUsername,
} from "../lib/profile";

const INPUT = "w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100";
const LABEL = "block text-sm font-medium text-gray-300 mb-2";
const BOX = "bg-gray-800 border border-gray-700 rounded-xl p-5 space-y-4";

function Picker({ library, selected, max, onChange }) {
  const [filter, setFilter] = useState("");
  const list = useMemo(() => {
    const q = normalizeText(filter);
    return library.filter((c) => !q || normalizeText(c.title).includes(q)).sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
  }, [library, filter]);
  const toggle = (id) => {
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id));
    else if (selected.length < max) onChange([...selected, id]);
  };
  return (
    <div>
      <input className={INPUT} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar na minha estante" />
      <p className="text-xs text-gray-400 my-2">{selected.length} de {max} escolhidas</p>
      <ul className="max-h-48 overflow-y-auto border border-gray-700 rounded-md divide-y divide-gray-700">
        {list.map((c) => (
          <li key={c.id}>
            <label className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-700">
              <input type="checkbox" checked={selected.includes(c.id)} disabled={!selected.includes(c.id) && selected.length >= max} onChange={() => toggle(c.id)} />
              {getCategory(categoryOf(c)).icon} {c.title}
            </label>
          </li>
        ))}
        {list.length === 0 && <li className="px-3 py-2 text-sm text-gray-400">Nada encontrado.</li>}
      </ul>
    </div>
  );
}

export default function ProfileEdit() {
  const { user } = useAuth();
  const uid = user.uid;
  const [form, setForm] = useState(defaultSettings());
  const [previous, setPrevious] = useState("");
  const [library, setLibrary] = useState([]);
  const [status, setStatus] = useState("loading");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { ok, text }

  useEffect(() => {
    Promise.all([fetchMyProfile(uid), fetchCollections(uid)])
      .then(([settings, lib]) => {
        if (settings) {
          setForm(settings);
          setPrevious(settings.username);
        }
        setLibrary(lib.filter((c) => !isGeneral(c)));
        setStatus("ready");
      })
      .catch((error) => {
        console.error("Erro ao carregar perfil:", error);
        setStatus("error");
      });
  }, [uid]);

  const set = (patch) => {
    setMessage(null);
    setForm((f) => ({ ...f, ...patch }));
  };
  const setShowcase = (id, patch) => set({ showcases: form.showcases.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const move = (index, delta) => {
    const next = [...form.showcases];
    const to = index + delta;
    if (to < 0 || to >= next.length) return;
    [next[index], next[to]] = [next[to], next[index]];
    set({ showcases: next });
  };
  const canAdd = (type) => {
    if (form.showcases.length >= MAX_SHOWCASES) return false;
    const count = form.showcases.filter((s) => s.type === type).length;
    return SHOWCASE_TYPES[type].unique ? count === 0 : count < MAX_CUSTOM;
  };

  const usernameProblem = form.username ? validateUsername(form.username) : null;
  const link = form.username ? `${window.location.origin}${window.location.pathname}#/u/${form.username}` : "";

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const saved = await saveMyProfile(uid, previous, form, library);
      setForm(saved);
      setPrevious(saved.username);
      setMessage({ ok: true, text: saved.visibility === "public" ? "Perfil salvo e publicado." : "Perfil salvo. Ele está privado: só nome, foto e banner aparecem." });
    } catch (error) {
      console.error("Erro ao salvar perfil:", error);
      setMessage({ ok: false, text: error.message || "Não foi possível salvar." });
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage({ ok: true, text: "Link copiado." });
    } catch {
      setMessage({ ok: false, text: link });
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-blue-400">Meu perfil</h1>
          <Link to="/" className="text-gray-400 hover:text-gray-100">Home</Link>
        </div>

        {status === "loading" && <p className="text-gray-400">Carregando...</p>}
        {status === "error" && <p className="text-red-400">Não foi possível carregar o perfil. Confira as regras do Firestore.</p>}

        {status === "ready" && (
          <>
            <section className={BOX}>
              <div>
                <label className={LABEL}>Nome de usuário</label>
                <div className="flex items-center gap-2">
                  <span className="text-gray-400">@</span>
                  <input className={INPUT} value={form.username} maxLength={20} onChange={(e) => set({ username: e.target.value.toLowerCase().replace(/\s/g, "") })} placeholder="seu_nome" />
                </div>
                <p className={`text-xs mt-1 ${usernameProblem ? "text-red-400" : "text-gray-400"}`}>
                  {usernameProblem ?? "Letras minúsculas, números e _. Se mudar, o link antigo deixa de funcionar."}
                </p>
              </div>
              <div>
                <label className={LABEL}>Quem pode ver</label>
                <div className="space-y-2 text-sm">
                  <label className="flex items-start gap-2">
                    <input type="radio" checked={form.visibility === "private"} onChange={() => set({ visibility: "private" })} className="mt-1" />
                    <span><strong>Privado:</strong> quem tiver o link vê só o nome de usuário, a foto e o banner.</span>
                  </label>
                  <label className="flex items-start gap-2">
                    <input type="radio" checked={form.visibility === "public"} onChange={() => set({ visibility: "public" })} className="mt-1" />
                    <span><strong>Público:</strong> qualquer pessoa com o link vê também a bio, as insígnias do que você coleciona e as vitrines que você ativar, sem precisar de conta.</span>
                  </label>
                </div>
              </div>
            </section>

            <section className={BOX}>
              <div>
                <label className={LABEL}>Foto de perfil (link)</label>
                <input className={INPUT} value={form.avatarUrl} onChange={(e) => set({ avatarUrl: e.target.value })} placeholder="https://exemplo.com/foto.jpg" />
                <ProfileImage src={form.avatarUrl} alt="Prévia da foto" className="w-20 h-20 rounded-full object-cover mt-3" />
              </div>
              <div>
                <label className={LABEL}>Banner (link)</label>
                <input className={INPUT} value={form.bannerUrl} onChange={(e) => set({ bannerUrl: e.target.value })} placeholder="https://exemplo.com/banner.jpg" />
                <ProfileImage src={form.bannerUrl} alt="Prévia do banner" className="w-full h-24 object-cover rounded-md mt-3" />
              </div>
              <p className="text-xs text-gray-500">Use imagens suas ou que você tenha direito de exibir. O endereço da imagem fica visível para quem abrir o perfil.</p>
            </section>

            <section className={BOX}>
              <div>
                <label className={LABEL}>Bio (opcional)</label>
                <textarea className={INPUT} rows={3} maxLength={MAX_BIO} value={form.bio} onChange={(e) => set({ bio: e.target.value })} />
                <p className="text-xs text-gray-500 text-right">{form.bio.length}/{MAX_BIO}</p>
              </div>
              <div>
                <label className={LABEL}>O que eu coleciono (insígnias)</label>
                <div className="flex flex-wrap gap-2">
                  {COLLECTION_TYPES.map((t) => {
                    const on = form.types.includes(t.id);
                    return (
                      <button key={t.id} type="button" onClick={() => set({ types: on ? form.types.filter((x) => x !== t.id) : [...form.types, t.id] })}
                        className={`px-3 py-1 rounded-full text-sm border ${on ? "bg-blue-600 border-blue-500" : "bg-gray-700 border-gray-600 hover:bg-gray-600"}`}>
                        {t.icon} {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className={BOX}>
              <h2 className="text-lg font-bold">Vitrines</h2>
              <p className="text-xs text-gray-400">Suas coleções não aparecem no perfil, só o que você colocar aqui (e só no perfil público). Ative, desative e reordene como quiser.</p>
              {form.showcases.map((s, i) => (
                <div key={s.id} className="border border-gray-700 rounded-lg p-4 space-y-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={s.enabled} onChange={(e) => setShowcase(s.id, { enabled: e.target.checked })} /> Ativa
                    </label>
                    <input className={`${INPUT} grow min-w-40`} value={s.title} maxLength={40} onChange={(e) => setShowcase(s.id, { title: e.target.value })} aria-label="Nome da vitrine" />
                    <button onClick={() => move(i, -1)} disabled={i === 0} className="px-2 py-1 bg-gray-700 rounded disabled:opacity-30" aria-label="Subir">↑</button>
                    <button onClick={() => move(i, 1)} disabled={i === form.showcases.length - 1} className="px-2 py-1 bg-gray-700 rounded disabled:opacity-30" aria-label="Descer">↓</button>
                    <button onClick={() => set({ showcases: form.showcases.filter((x) => x.id !== s.id) })} className="text-red-400 hover:text-red-300 text-sm">Remover</button>
                  </div>
                  <p className="text-xs text-gray-400">{SHOWCASE_TYPES[s.type].label}: {SHOWCASE_TYPES[s.type].hint}</p>
                  {SHOWCASE_TYPES[s.type].picks && (
                    <Picker library={library} selected={s.ids} max={SHOWCASE_TYPES[s.type].max} onChange={(ids) => setShowcase(s.id, { ids })} />
                  )}
                  {s.type === "stats" && (
                    <div className="flex flex-wrap gap-4 text-sm">
                      {Object.entries(STAT_KEYS).map(([key, label]) => (
                        <label key={key} className="flex items-center gap-2">
                          <input type="checkbox" checked={s.stats?.[key] === true} onChange={(e) => setShowcase(s.id, { stats: { ...s.stats, [key]: e.target.checked } })} /> {label}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                {Object.entries(SHOWCASE_TYPES).map(([type, def]) => (
                  <button key={type} disabled={!canAdd(type)} onClick={() => set({ showcases: normalizeSettings({ ...form, showcases: [...form.showcases, newShowcase(type)] }).showcases })}
                    className="px-3 py-2 rounded-md bg-gray-700 hover:bg-gray-600 text-sm disabled:opacity-40 disabled:cursor-not-allowed">
                    + {def.label}
                  </button>
                ))}
              </div>
            </section>

            <div className="flex items-center gap-4 flex-wrap">
              <button onClick={save} disabled={saving || !form.username || !!usernameProblem}
                className="px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold disabled:opacity-50 disabled:cursor-not-allowed">
                {saving ? "Salvando..." : "Salvar perfil"}
              </button>
              {previous && (
                <>
                  <Link to={`/u/${previous}`} className="underline text-gray-300">Ver meu perfil</Link>
                  <button onClick={copy} className="underline text-gray-300">Copiar link</button>
                </>
              )}
              {message && <span className={message.ok ? "text-green-400 text-sm" : "text-red-400 text-sm break-all"}>{message.text}</span>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
