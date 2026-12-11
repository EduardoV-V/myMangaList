import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import CoverImage from "../components/CoverImage";
import { useAuth } from "../auth/AuthContext";
import {
  createCollection,
  fetchCollection,
  removeCollection,
  updateCollection,
} from "../data/collections";
import { fetchGroups, removeItemFromGroups, setItemGroups } from "../data/groups";
import { sendSuggestion } from "../data/suggestions";
import { DEFAULT_CATEGORY, MAX_DETAIL, MAX_NOTES, getCategory, isCategoryId, isItemCategory } from "../lib/categories";
import { formatNumberForInput, parsePrice, slugify } from "../lib/prices";
import { suggestionTarget } from "../lib/suggestion";

const INPUT = "w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100";
const LABEL = "block text-sm font-medium text-gray-300 mb-2";

const newVolume = (id) => ({ id, title: "", coverUrl: "", owned: false, pricePaid: "" });

export default function CollectionForm() {
  const { id } = useParams();
  const { user } = useAuth();
  const uid = user.uid;
  const navigate = useNavigate();
  const [params] = useSearchParams();

  // Nova: a categoria vem do link (?cat=). Ao editar, vem do documento salvo.
  const [categoryId, setCategoryId] = useState(isCategoryId(params.get("cat")) ? params.get("cat") : DEFAULT_CATEGORY);
  const category = getCategory(categoryId);
  const item = isItemCategory(categoryId); // item avulso: nunca é "coleção" nem "volume único" na tela
  const [groups, setGroups] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [collectionType, setCollectionType] = useState("multi");
  const [saving, setSaving] = useState(false);
  const [catalogId, setCatalogId] = useState(null);
  const [suggest, setSuggest] = useState(false);
  const [note, setNote] = useState("");
  const [formData, setFormData] = useState({
    title: "",
    coverUrl: "",
    coverPrice: "",
    detail: "",
    year: "",
    notes: "",
    volumes: [],
  });

  // Grupos da categoria (para marcar em quais este item entra).
  useEffect(() => {
    let cancelled = false;
    fetchGroups(uid)
      .then((all) => {
        if (cancelled) return;
        const mine = all.filter((g) => g.category === categoryId);
        setGroups(mine);
        if (id) setSelectedGroups(mine.filter((g) => g.itemIds.includes(id)).map((g) => g.id));
      })
      .catch((error) => console.error("Erro ao carregar grupos:", error));
    return () => {
      cancelled = true;
    };
  }, [uid, categoryId, id]);

  /* ------------------ carregar ao editar ------------------ */
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    fetchCollection(uid, id)
      .then((data) => {
        if (cancelled || !data) return;
        setFormData({
          title: data.title ?? "",
          coverUrl: data.coverUrl ?? "",
          coverPrice: formatNumberForInput(data.coverPrice),
          detail: data.detail ?? "",
          year: data.year ? String(data.year) : "",
          notes: data.notes ?? "",
          volumes: data.volumes.map((v) => ({ ...v, pricePaid: formatNumberForInput(v.pricePaid) })),
        });
        setCollectionType(data.type === "single" ? "single" : "multi");
        setCatalogId(data.catalogId ?? null);
        setCategoryId(data.category);
      })
      .catch((error) => console.error("Erro ao carregar coleção:", error));
    return () => {
      cancelled = true;
    };
  }, [id, uid]);

  /* ------------------ handlers ------------------ */
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleVolumeChange = (index, field, value) => {
    setFormData((prev) => ({
      ...prev,
      volumes: prev.volumes.map((v, i) => (i === index ? { ...v, [field]: value } : v)),
    }));
  };

  // O número do volume não muda quando outro é removido.
  const addNewVolume = () => {
    setFormData((prev) => ({
      ...prev,
      volumes: [...prev.volumes, newVolume(Math.max(0, ...prev.volumes.map((v) => v.id)) + 1)],
    }));
  };

  const removeVolume = (index) => {
    setFormData((prev) => ({ ...prev, volumes: prev.volumes.filter((_, i) => i !== index) }));
  };

  const handleSinglePriceChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      volumes: [{ ...(prev.volumes[0] ?? newVolume(1)), pricePaid: value }],
    }));
  };

  /* ------------------ salvar ------------------ */
  const goBack = () => navigate(`/c/${categoryId}`);

  const saveCollection = async () => {
    const single = item || collectionType === "single";
    const year = formData.year.trim() ? Number(formData.year) : null;
    if (year !== null && !(Number.isInteger(year) && year >= 1000 && year <= 2100)) {
      alert("Ano inválido.");
      return;
    }
    if (single && formData.volumes.length > 1) {
      const ok = window.confirm(
        `Volume único mantém só um volume. Os outros ${formData.volumes.length - 1} serão removidos. Continuar?`
      );
      if (!ok) return;
    }

    let volumes;
    if (single) {
      // Volume único sempre tem volumes[0], para poder ser marcado como possuído.
      const base = formData.volumes[0] ?? { ...newVolume(1), owned: item }; // item avulso novo já nasce "na coleção"
      volumes = [
        {
          ...base,
          title: formData.title,
          coverUrl: formData.coverUrl,
          pricePaid: parsePrice(base.pricePaid),
        },
      ];
    } else {
      volumes = formData.volumes.map((v) => ({ ...v, pricePaid: parsePrice(v.pricePaid) }));
    }

    const data = {
      title: formData.title.trim(),
      coverUrl: formData.coverUrl.trim(),
      type: single ? "single" : "collection",
      category: categoryId,
      coverPrice: parsePrice(formData.coverPrice),
      volumes,
      // Detalhes só existem nas categorias novas (mangás ficam como sempre foram).
      ...(category.detail ? { detail: formData.detail.trim().slice(0, MAX_DETAIL), year, notes: formData.notes.trim().slice(0, MAX_NOTES) } : {}),
    };

    setSaving(true);
    try {
      let savedId = id;
      if (id) await updateCollection(uid, id, data);
      else savedId = await createCollection(uid, data);
      try {
        await setItemGroups(uid, savedId, groups, selectedGroups);
      } catch (error) {
        console.error("Erro ao atualizar grupos:", error);
        alert("Salvo, mas não foi possível atualizar os grupos.");
      }
      if (suggest && category.catalog) {
        try {
          await sendSuggestion(user, { ...data, catalogId }, note);
        } catch (error) {
          console.error("Erro ao enviar sugestão:", error);
          alert(`A coleção foi salva, mas a sugestão não foi enviada: ${error.message}`);
        }
      }
      goBack();
    } catch (error) {
      console.error("Erro ao salvar coleção: ", error);
      alert(error.message || "Erro ao salvar coleção. Veja o console para mais detalhes.");
      setSaving(false);
    }
  };

  const deleteCollection = async () => {
    if (!window.confirm(item ? "Tem certeza que deseja excluir este item?" : "Tem certeza que deseja excluir esta coleção?")) return;
    try {
      await removeCollection(uid, id);
      await removeItemFromGroups(uid, id).catch((error) => console.error("Erro ao limpar grupos:", error));
      goBack();
    } catch (error) {
      console.error("Erro ao excluir coleção: ", error);
      alert("Erro ao excluir coleção.");
    }
  };

  /* ------------------ render ------------------ */
  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full py-8">
      <div className="flex justify-center w-full px-4">
        <div className="w-full max-w-4xl bg-gray-800 rounded-xl shadow-md p-6 border border-gray-700">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-blue-400">
              {item
                ? `${id ? "Editar" : "Adicionar"} ${category.singular}`
                : `${id ? "Editar Coleção" : "Adicionar Nova Coleção"}${category.id === DEFAULT_CATEGORY ? "" : ` · ${category.label}`}`}
            </h2>
            <button
              onClick={goBack}
              className="text-gray-400 hover:text-gray-100 px-4 py-2 rounded-lg transition-colors"
            >
              Voltar
            </button>
          </div>

          <div className="space-y-6">
            {!item && (
            <div>
              <label className={LABEL}>Tipo de Coleção</label>
              <div className="flex space-x-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    value="multi"
                    checked={collectionType === "multi"}
                    onChange={() => setCollectionType("multi")}
                    className="mr-2"
                  />
                  Múltiplos Volumes
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    value="single"
                    checked={collectionType === "single"}
                    onChange={() => setCollectionType("single")}
                    className="mr-2"
                  />
                  Volume Único
                </label>
              </div>
            </div>
            )}

            <div>
              <label className={LABEL}>{item ? "Nome" : "Nome da Coleção"}</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                className={INPUT}
                placeholder={item ? "" : category.id === "hq" ? "Ex: Turma da Mônica" : "Ex: One Piece"}
              />
              {!id && formData.title && (
                <p className="text-xs text-gray-400 mt-1">
                  ID da coleção: {slugify(formData.title)} (se já existir, será acrescentado um número)
                </p>
              )}
            </div>

            <div>
              <label className={LABEL}>Link da Capa</label>
              <input
                type="text"
                name="coverUrl"
                value={formData.coverUrl}
                onChange={handleInputChange}
                className={INPUT}
                placeholder="https://exemplo.com/capa.jpg"
              />
              {formData.coverUrl && (
                <div className="mt-3">
                  <CoverImage
                    src={formData.coverUrl}
                    className="h-60 w-44 object-contain mx-auto border border-gray-600 rounded-md"
                    alt="preview capa"
                  />
                </div>
              )}
            </div>

            <div>
              <label className={LABEL}>{item ? "Valor de capa / preço de lançamento (opcional)" : "Valor de capa da coleção (opcional)"}</label>
              <input
                type="text"
                name="coverPrice"
                value={formData.coverPrice}
                onChange={handleInputChange}
                className={INPUT}
                placeholder="Ex: 34,90"
              />
            </div>

            {category.detail && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className={LABEL}>{category.detail} (opcional)</label>
                  <input type="text" name="detail" maxLength={MAX_DETAIL} value={formData.detail} onChange={handleInputChange} className={INPUT} />
                </div>
                <div>
                  <label className={LABEL}>Ano (opcional)</label>
                  <input type="text" name="year" inputMode="numeric" maxLength={4} value={formData.year} onChange={handleInputChange} className={INPUT} placeholder="Ex: 1998" />
                </div>
                <div className="md:col-span-3">
                  <label className={LABEL}>Observações (opcional)</label>
                  <textarea name="notes" maxLength={MAX_NOTES} rows={3} value={formData.notes} onChange={handleInputChange} className={INPUT} placeholder="Estado de conservação, edição, número de série..." />
                </div>
              </div>
            )}

            {groups.length > 0 && (
              <div>
                <label className={LABEL}>Grupos</label>
                <div className="flex flex-wrap gap-4">
                  {groups.map((g) => (
                    <label key={g.id} className="flex items-center text-sm text-gray-200">
                      <input
                        type="checkbox"
                        className="mr-2"
                        checked={selectedGroups.includes(g.id)}
                        onChange={(e) => setSelectedGroups((prev) => (e.target.checked ? [...prev, g.id] : prev.filter((x) => x !== g.id)))}
                      />
                      {g.title}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {category.catalog && (
            <div className="border border-gray-700 rounded-lg p-4 bg-gray-800">
              <label className="flex items-center text-sm text-gray-200">
                <input type="checkbox" checked={suggest} onChange={(e) => setSuggest(e.target.checked)} className="mr-2" />
                Sugerir ao catálogo
              </label>
              {suggest && (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-gray-400">
                    {suggestionTarget({ catalogId, title: formData.title }).kind === "edit"
                      ? "Será enviada como CORREÇÃO desta coleção do catálogo (nome, capas e volumes que faltam)."
                      : "Será enviada como NOVA coleção para o catálogo."}{" "}
                    Só vão o nome, as capas e os volumes; seus volumes marcados e valores pagos não são enviados.
                  </p>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={500}
                    className={INPUT}
                    placeholder="Observação para o administrador (opcional)"
                  />
                </div>
              )}
            </div>
            )}

            <div className="flex justify-between pt-4 border-t border-gray-700">
              {id && (
                <button onClick={deleteCollection} className="px-4 py-2 bg-red-700 text-white rounded-md">
                  {item ? "Excluir item" : "Excluir Coleção"}
                </button>
              )}

              <button
                onClick={saveCollection}
                className="px-6 py-2 bg-blue-600 text-white rounded-md ml-auto disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={saving || !formData.title.trim() || !formData.coverUrl.trim()}
              >
                {id ? "Atualizar" : "Salvar"} {item ? "item" : "Coleção"}
              </button>
            </div>

            {!item && collectionType === "multi" ? (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-300">Volumes</h3>
                  <button onClick={addNewVolume} className="bg-blue-600 px-3 py-2 rounded-md">
                    + Adicionar Volume
                  </button>
                </div>

                <div className="space-y-4">
                  {formData.volumes.map((volume, index) => (
                    <div key={volume.id} className="border border-gray-700 rounded-lg p-4 bg-gray-800">
                      <div className="flex justify-between items-center mb-3">
                        <h4 className="font-medium text-gray-300">{category.volumeLabel === "#" ? `#${volume.id}` : `Volume ${volume.id}`}</h4>
                        <button
                          onClick={() => removeVolume(index)}
                          className="text-red-400 hover:text-red-300"
                        >
                          Remover
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-400 mb-1">
                            Nome do Volume
                          </label>
                          <input
                            type="text"
                            value={volume.title}
                            onChange={(e) => handleVolumeChange(index, "title", e.target.value)}
                            className={INPUT}
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-400 mb-1">
                            Link da Capa
                          </label>
                          <input
                            type="text"
                            value={volume.coverUrl}
                            onChange={(e) => handleVolumeChange(index, "coverUrl", e.target.value)}
                            className={INPUT}
                          />
                          {volume.coverUrl && (
                            <CoverImage
                              src={volume.coverUrl}
                              className="h-32 w-24 object-cover border border-gray-600 rounded mt-2 mx-auto"
                              alt="preview volume"
                            />
                          )}
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-400 mb-1">
                            Valor pago (opcional)
                          </label>
                          <input
                            type="text"
                            value={volume.pricePaid ?? ""}
                            onChange={(e) => handleVolumeChange(index, "pricePaid", e.target.value)}
                            className={INPUT}
                            placeholder="Ex: 25,00"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="border border-gray-700 rounded-lg p-4 bg-gray-800">
                <h3 className="text-lg font-medium text-gray-300 mb-4">{item ? "Valor pago" : "Volume Único"}</h3>
                <label className="block text-sm font-medium text-gray-400 mb-1">
                  Valor pago (opcional)
                </label>
                <input
                  type="text"
                  value={formData.volumes[0]?.pricePaid ?? ""}
                  onChange={(e) => handleSinglePriceChange(e.target.value)}
                  className={INPUT}
                  placeholder="Ex: 34,90"
                />
                <p className="text-gray-400 text-sm mt-2">
                  Se ficar vazio, o valor de capa da coleção é usado quando o volume estiver marcado como possuído.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
