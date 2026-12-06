import { FaArrowDown, FaArrowUp, FaPencilAlt, FaCheck } from "react-icons/fa";

export default function SortSelector({
  sortOrder,
  setSortOrder,
  isEditingOrder,
  setIsEditingOrder,
  onSaveOrder,
  orderAsc,
  setOrderAsc,
}) {
  const alphabetical = sortOrder === "alphabetical";

  const toggleMode = () => {
    setSortOrder(alphabetical ? "custom" : "alphabetical");
    setIsEditingOrder(false);
  };

  const toggleAction = () => {
    if (alphabetical) {
      setOrderAsc(!orderAsc);
      return;
    }
    if (isEditingOrder) onSaveOrder();
    setIsEditingOrder(!isEditingOrder);
  };

  return (
    <div className="flex items-center gap-2 mb-6 w-full max-w-7xl mx-auto px-4">
      <button
        className="text-lg font-bold text-white hover:text-blue-400 transition-colors"
        onClick={toggleMode}
      >
        {alphabetical ? "Nome" : "Personalizada"}
      </button>

      <button
        className="text-white hover:text-blue-400 transition-colors"
        onClick={toggleAction}
        aria-label={alphabetical ? "Inverter ordem" : isEditingOrder ? "Salvar ordem" : "Editar ordem"}
      >
        {alphabetical ? (
          orderAsc ? <FaArrowDown /> : <FaArrowUp />
        ) : isEditingOrder ? (
          <FaCheck />
        ) : (
          <FaPencilAlt />
        )}
      </button>
    </div>
  );
}
