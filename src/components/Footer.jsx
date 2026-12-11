import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="bg-gray-900 text-gray-500 text-xs text-center px-4 py-6 border-t border-gray-800">
      <p>© 2026. All Rights Reserved. · <Link to="/termos" className="underline">Termos de uso</Link> · <Link to="/privacidade" className="underline">Privacidade</Link></p>
      <p className="mt-1">
        As imagens são protegidas por direitos autorais de suas respectivas editoras, utilizadas para fins informativos e de catalogação, sem finalidade comercial.
      </p>
    </footer>
  );
}
