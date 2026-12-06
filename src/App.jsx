import { HashRouter, Route, Routes } from "react-router-dom";
import CollectionForm from "./pages/CollectionForm";
import Home from "./pages/Home";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/add-collection" element={<CollectionForm />} />
        <Route path="/edit-collection/:id" element={<CollectionForm />} />
      </Routes>
    </HashRouter>
  );
}
