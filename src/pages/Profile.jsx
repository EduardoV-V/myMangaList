import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import CoverImage from "../components/CoverImage";
import ProfileImage from "../components/ProfileImages";
import ReportModal from "../components/ReportModal";
import { fetchPublicProfile } from "../data/profiles";
import { COLLECTION_TYPES, STAT_KEYS } from "../lib/profile";
import { isItemCategory } from "../lib/categories";
import { formatPrice } from "../lib/prices";

const TYPE_BY_ID = Object.fromEntries(COLLECTION_TYPES.map((t) => [t.id, t]));

function Showcase({ s }) {
  if (s.type === "stats") {
    const entries = Object.entries(s.stats ?? {});
    if (!entries.length) return null;
    return (
      <section>
        <h2 className="text-xl font-bold mb-3">{s.title}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {entries.map(([key, value]) => (
            <div key={key} className="bg-gray-800 border border-gray-700 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-blue-400">
                {key === "invested" ? `R$ ${formatPrice(value)}` : key === "completion" ? `${value}%` : value}
              </p>
              <p className="text-xs text-gray-400 mt-1">{STAT_KEYS[key]}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }
  if (!s.items?.length) return null;
  return (
    <section>
      <h2 className="text-xl font-bold mb-3">{s.title}</h2>
      <div className="grid grid-cols-2 min-[500px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
        {s.items.map((c) => (
          <div key={c.id} className="bg-gray-800 border border-gray-700 rounded-xl p-3 flex flex-col">
            <CoverImage src={c.coverUrl} alt={c.title} loading="lazy" className="rounded-lg mx-auto object-cover shadow-md" style={{ width: "150px", height: "225px" }} />
            <h3 className="text-center font-bold mt-3 text-sm grow">{c.title}</h3>
            <p className="text-center text-xs text-gray-400 mt-1">
              {isItemCategory(c.category) ? (s.type === "wanted" ? "Procurando" : c.owned ? "Tenho" : "") : c.type === "single" ? (c.owned ? "Tenho" : "Volume único") : `${c.owned}/${c.total} volumes`}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Página pública: https://.../#/u/nome. Não exige login. */
export default function Profile() {
  const { username } = useParams();
  const { user } = useAuth();
  const [profile, setProfile] = useState(undefined); // undefined: carregando; null: não existe
  const [failed, setFailed] = useState(false);
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setProfile(undefined);
    fetchPublicProfile(username)
      .then((p) => !cancelled && setProfile(p))
      .catch((error) => {
        console.error("Erro ao carregar perfil:", error);
        if (!cancelled) setFailed(true);
      });
    document.title = `@${username} · MyMangaList`;
    const robots = document.createElement("meta"); // perfis não entram em buscadores
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    return () => {
      cancelled = true;
      robots.remove();
      document.title = "MyMangaList";
    };
  }, [username]);

  const isPublic = profile?.visibility === "public";
  const mine = user && profile && user.uid === profile.uid;

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full pb-10">
      {failed ? (
        <p className="text-center text-gray-400 pt-20">Não foi possível carregar o perfil.</p>
      ) : profile === undefined ? (
        <p className="text-center text-gray-400 pt-20">Carregando...</p>
      ) : profile === null ? (
        <div className="text-center pt-20 text-gray-400">
          <p>Perfil não encontrado.</p>
          <Link to="/" className="underline mt-4 inline-block">Ir para o início</Link>
        </div>
      ) : (
        <>
          <div className="h-40 sm:h-56 bg-gray-800">
            <ProfileImage src={profile.bannerUrl} alt="Banner" className="w-full h-full object-cover" />
          </div>
          <div className="max-w-5xl mx-auto px-4">
            <div className="flex items-end gap-4 -mt-12 sm:-mt-16 mb-4">
              <ProfileImage
                src={profile.avatarUrl}
                alt={`Foto de @${profile.username}`}
                className="w-24 h-24 sm:w-32 sm:h-32 rounded-full object-cover border-4 border-gray-900 bg-gray-700"
                fallback={<div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-gray-900 bg-gray-700 flex items-center justify-center text-3xl">👤</div>}
              />
              <div className="pb-2">
                <h1 className="text-2xl sm:text-3xl font-bold">@{profile.username}</h1>
                {isPublic && profile.types?.length > 0 && (
                  <ul className="flex flex-wrap gap-2 mt-2">
                    {profile.types.map((id) => (
                      <li key={id} title={TYPE_BY_ID[id]?.label} className="text-sm bg-gray-800 border border-gray-700 rounded-full px-3 py-1">
                        {TYPE_BY_ID[id]?.icon} {TYPE_BY_ID[id]?.label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="ml-auto pb-2 text-sm flex gap-4">
                {mine && <Link to="/perfil" className="underline text-gray-300">Editar perfil</Link>}
                {user && !mine && <button onClick={() => setReporting(true)} className="underline text-gray-500 hover:text-red-400">Denunciar</button>}
                <Link to="/" className="underline text-gray-400">{user ? "Minha coleção" : "MyMangaList"}</Link>
              </div>
            </div>

            {!isPublic ? (
              <p className="text-gray-400 mt-10 text-center">Este perfil é privado.</p>
            ) : (
              <div className="space-y-10 mt-6">
                {profile.bio && <p className="text-gray-300 whitespace-pre-wrap max-w-2xl">{profile.bio}</p>}
                {(profile.showcases ?? []).map((s) => (
                  <Showcase key={s.id} s={s} />
                ))}
                {(profile.showcases ?? []).length === 0 && <p className="text-gray-500">Este perfil ainda não tem vitrines.</p>}
              </div>
            )}
          </div>
        </>
      )}
      {reporting && profile && <ReportModal reporterUid={user.uid} profile={profile} onClose={() => setReporting(false)} />}
    </div>
  );
}
