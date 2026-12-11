import { Link } from "react-router-dom";
import { CONTACT_EMAIL } from "../config";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full py-8 px-4">
      <article className="max-w-2xl mx-auto space-y-4 leading-relaxed">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-blue-400">Política de privacidade</h1>
          <Link to="/" className="text-gray-400 hover:text-gray-100">Início</Link>
        </div>
        <p className="text-sm text-gray-400">Última atualização: 11/12/2026</p>

        <p>
          O MyMangaList é um serviço gratuito para registrar coleções. Esta página explica quais dados
          pessoais são tratados e como você controla cada um deles, conforme a Lei Geral de Proteção de
          Dados (LGPD, Lei 13.709/2018). As regras de convivência estão nos <Link to="/termos" className="underline">termos de uso</Link>.
        </p>

        <h2 className="text-xl font-bold pt-2">Quais dados tratamos</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li><strong>E-mail e senha:</strong> usados para entrar. A senha é guardada pelo Firebase Authentication apenas como hash; nem o site nem o administrador conseguem ver a senha.</li>
          <li><strong>Suas coleções:</strong> títulos, volumes que você possui e valores que você informou pagar.</li>
          <li><strong>Perfil:</strong> e-mail, data de criação da conta e situação da conta.</li>
          <li><strong>Perfil compartilhável (opcional):</strong> nome de usuário, foto, banner, bio e as vitrines que você ativar. Se o perfil for <em>privado</em>, só nome de usuário, foto e banner ficam visíveis para quem tiver o link. Se for <em>público</em>, qualquer pessoa com o link vê também o que você escolher exibir (como coleções favoritas e estatísticas). Você pode voltar para privado ou apagar o perfil a qualquer momento, e ele não é indexado por buscadores.</li>
          <li><strong>Sugestões ao catálogo (opcional):</strong> nome, capas e volumes de uma coleção que você decidir sugerir; seus volumes marcados e valores pagos não são enviados.</li>
          <li><strong>Convite:</strong> o cadastro exige um convite; guardamos o código usado e o seu e-mail no registro do convite.</li>
          <li><strong>Denúncias e suspensão:</strong> se você denunciar um perfil, guardamos o seu usuário, o motivo e a data, visíveis só ao administrador. Depois de resolvida, a denúncia é apagada em no máximo 30 dias. Se uma conta for suspensa por violar as regras de uso, guardamos o e-mail e o motivo para impedir um novo cadastro; isso permanece mesmo depois de excluir a conta.</li>
          <li><strong>Mensagens de feedback:</strong> o texto que você enviar, junto com seu e-mail e a data.</li>
          <li><strong>Armazenamento no navegador:</strong> cache das suas coleções e da sessão de login, para o site abrir mais rápido. Não usamos anúncios nem rastreadores de terceiros.</li>
        </ul>

        <h2 className="text-xl font-bold pt-2">Para que usamos</h2>
        <p>
          Somente para oferecer o serviço: autenticar você, guardar e exibir suas coleções, administrar contas
          e responder aos avisos enviados. Não vendemos nem compartilhamos seus dados para outras finalidades.
        </p>

        <h2 className="text-xl font-bold pt-2">Onde ficam os dados</h2>
        <p>
          Os dados ficam em serviços do Google (Firebase). O banco de dados (Firestore) está na região de São
          Paulo. O serviço de login (Firebase Authentication) é operado pelo Google e pode tratar dados fora do
          Brasil. A comunicação é protegida por HTTPS e o Google criptografa os dados armazenados.
        </p>

        <h2 className="text-xl font-bold pt-2">Por quanto tempo</h2>
        <p>
          Enquanto sua conta existir. Ao excluir a conta, apagamos suas coleções, seus feedbacks, seu perfil e o
          login. Cópias de segurança do Google podem levar até 180 dias para serem eliminadas.
        </p>

        <h2 className="text-xl font-bold pt-2">Seus direitos</h2>
        <p>
          Você pode, entre outros direitos, acessar e levar seus dados e pedir a exclusão deles. Em{" "}
          <Link to="/conta" className="underline">Minha conta</Link> você baixa todos os seus dados e exclui a
          conta sozinho. Para qualquer outro pedido, fale com o responsável:{" "}
          {CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a> : "[e-mail de contato a definir]"}.
        </p>

        <h2 className="text-xl font-bold pt-2">Imagens e dados dos títulos</h2>
        <p>
          Capas e nomes dos títulos pertencem às editoras e aparecem aqui apenas como referência para a
          organização da sua coleção.
        </p>
      </article>
    </div>
  );
}
