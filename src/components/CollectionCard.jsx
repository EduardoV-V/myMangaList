import { Link } from "react-router-dom";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { categoryOf, getCategory } from "../lib/categories";
import { progressLabel } from "../lib/prices";
import CoverImage from "./CoverImage";

const CARD_CLASS =
  "bg-gray-800 shadow-lg rounded-xl p-3 hover:scale-105 transition-transform duration-300 group relative border border-gray-700";

function CardContent({ collection }) {
  return (
    <>
      <CoverImage
        src={collection.coverUrl}
        alt={collection.title}
        className="rounded-lg mx-auto object-cover shadow-md"
        style={{ width: "150px", height: getCategory(categoryOf(collection)).square ? "150px" : "225px" }}
      />
      <h2 className="text-center font-bold mt-3 text-gray-100">{collection.title}</h2>
      {collection.detail && getCategory(categoryOf(collection)).detail && <p className="text-center text-xs text-gray-400">{collection.detail}</p>}
      <p className="text-center text-xs text-gray-400 mt-1">{progressLabel(collection)}</p>
    </>
  );
}

/** Cartão normal: abre os detalhes ao clicar e tem atalho de edição. */
export function CollectionCard({ collection, onOpen }) {
  return (
    <div className={`${CARD_CLASS} cursor-pointer`} onClick={() => onOpen(collection)}>
      <CardContent collection={collection} />
      <Link
        to={`/edit-collection/${collection.id}`}
        aria-label={`Editar ${collection.title}`}
        className="absolute top-2 right-2 bg-gray-900/80 text-gray-100 p-1.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-300 shadow-md"
        onClick={(e) => e.stopPropagation()}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      </Link>
    </div>
  );
}

/** Cartão arrastável, usado no modo de edição da ordem. */
export function SortableCollectionCard({ collection }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: collection.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`${CARD_CLASS} cursor-grab touch-none`}
    >
      <CardContent collection={collection} />
    </div>
  );
}
