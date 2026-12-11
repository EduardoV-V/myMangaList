import CoverImage from "./CoverImage";
import { categoryOf, getCategory, isItemCategory } from "../lib/categories";
import { collectionTotal, formatPrice, progressLabel, volumePrice } from "../lib/prices";

export default function CollectionModal({ collection, onClose, onToggleOwned }) {
  const single = collection.type === "single";
  const category = getCategory(categoryOf(collection));
  const item = isItemCategory(collection);
  const info = [collection.detail && `${category.detail}: ${collection.detail}`, collection.year && `Ano: ${collection.year}`].filter(Boolean);
  const ownedCount = collection.volumes.filter((v) => v.owned).length;

  return (
    <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 rounded-xl p-6 w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col border border-gray-700 shadow-2xl">
        <div className="flex items-start justify-between border-b border-gray-700 pb-6 mb-4">
          <div className="flex-1 pr-6">
            <h2 className="text-2xl font-bold text-gray-100">{collection.title}</h2>
            <p className="text-gray-400">
              {single ? progressLabel(collection) : `${ownedCount}/${collection.volumes.length} volumes adquiridos`}
            </p>
            {info.length > 0 && <p className="text-gray-400 text-sm mt-1">{info.join(" · ")}</p>}
            {collection.notes && <p className="text-gray-300 text-sm mt-2 whitespace-pre-line">{collection.notes}</p>}
            <p className="text-gray-300 mt-2 font-semibold">
              {item ? "Valor" : "Total desta coleção"}: R$ {formatPrice(collectionTotal(collection))}
            </p>
          </div>

          {collection.coverUrl && (
            <CoverImage
              src={collection.coverUrl}
              alt="Capa da coleção"
              className="hidden md:block w-36 h-52 object-cover rounded-md shadow-lg border border-gray-700"
            />
          )}

          <button
            className="text-gray-400 hover:text-gray-100 text-3xl transition-colors ml-4 px-2"
            onClick={onClose}
            aria-label="Fechar"
          >
            &times;
          </button>
        </div>

        <div className="overflow-y-auto grow">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6 p-4">
            {collection.volumes.map((vol) => (
              <div key={vol.id} className="flex flex-col items-center">
                <div className="relative">
                  <CoverImage
                    src={vol.coverUrl}
                    alt={`Volume ${vol.id}`}
                    className={`rounded-md cursor-pointer object-contain transition-all duration-300 ${
                      vol.owned ? "opacity-100 ring-2 ring-green-500" : "opacity-60 hover:opacity-80"
                    }`}
                    style={{ height: "160px", width: "140px" }}
                    onClick={() => onToggleOwned(collection.id, vol.id)}
                  />
                  {vol.owned && (
                    <div className="absolute bottom-2 right-2 bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs shadow-md">
                      ✓
                    </div>
                  )}
                </div>
                <p className="text-sm mt-2 font-medium text-gray-300">
                  {single ? (item ? (vol.owned ? "Tenho" : "Toque para marcar") : collection.title) : `${category.volumeLabel} ${vol.id}`}
                </p>
                {vol.owned && (
                  <p className="text-xs text-gray-400 mt-1">
                    Pago: R$ {formatPrice(volumePrice(vol, collection.coverPrice))}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
