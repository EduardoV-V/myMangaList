import { Link } from "react-router-dom";
import { CONTACT_EMAIL } from "../config";
import { TERMS_VERSION } from "../lib/terms";

const H2 = "text-xl font-bold pt-2";

export default function Terms() {
  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full py-8 px-4">
      <article className="max-w-2xl mx-auto space-y-4 leading-relaxed">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-blue-400">Termos de uso</h1>
          <Link to="/" className="text-gray-400 hover:text-gray-100">Início</Link>
        </div>
        <p className="text-sm text-gray-400">Versão {TERMS_VERSION}</p>

        <p className="text-lg font-bold border-l-4 border-blue-500 pl-4">
          Somos um site a favor das pautas LGBTQIA+ e totalmente contra o racismo.
        </p>

        <h2 className={H2}>1. O que é o serviço</h2>
        <p>
          O MyMangaList é um serviço gratuito, feito por uma pessoa, para organizar coleções (mangás, livros,
          discos, jogos e outros itens) e, se você quiser, mostrar um perfil público. O acesso é só por convite.
          Ao criar a conta você declara que leu e aceita estes termos e a{" "}
          <Link to="/privacidade" className="underline">política de privacidade</Link>.
        </p>

        <h2 className={H2}>2. Seus dados, sem enrolação</h2>
        <p>
          O único dado pessoal que pedimos para criar a conta é o seu <strong>e-mail</strong>. Todo o resto que
          fica guardado é <strong>conteúdo seu</strong>, escolhido por você: a sua coleção (títulos, volumes,
          valores que você informa) e os textos e imagens que você mesmo escreve ou aponta, como nome de usuário,
          bio, links de foto e banner, nomes de grupos e vitrines. Não pedimos nome real, telefone, CPF nem
          endereço, e não vendemos nem compartilhamos dados com anunciantes.
        </p>
        <p>
          Os serviços do Google (login e banco de dados) e do GitHub (hospedagem do site) registram dados
          técnicos de acesso, como o endereço IP, nas condições deles. Detalhes na{" "}
          <Link to="/privacidade" className="underline">política de privacidade</Link>. Você baixa ou apaga tudo
          em <Link to="/conta" className="underline">Minha conta</Link>.
        </p>

        <h2 className={H2}>3. Ódio não é bem-vindo aqui</h2>
        <p className="font-bold">
          Homofobia, racismo, transfobia, nazismo e qualquer outro discurso de ódio NÃO SÃO BEM-VINDOS. Aqui não
          tem &quot;era só brincadeira&quot;. Apareceu em perfil, bio, nome de usuário, nome de grupo, vitrine,
          sugestão ou feedback: o conteúdo sai e a conta é banida.
        </p>

        <h2 className={H2}>4. O que pode levar ao banimento</h2>
        <p>Qualquer uma destas condutas pode resultar em remoção do conteúdo e suspensão ou banimento da conta, sem aviso prévio:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>discurso de ódio (homofobia, racismo, transfobia, nazismo, xenofobia, intolerância religiosa etc.);</li>
          <li>links não autorizados ou fraudulentos (golpes, phishing, propaganda, links para baixar conteúdo pirata);</li>
          <li>conteúdo sexual;</li>
          <li>uso de bots ou automações no site;</li>
          <li>falsidade de identidade (fingir ser outra pessoa, marca ou o administrador);</li>
          <li>assédio e ameaças;</li>
          <li>exposição de dados privados de outras pessoas;</li>
          <li>conteúdo ilegal perante a legislação brasileira;</li>
          <li>evasão de banimento ou suspensão (criar outra conta para voltar).</li>
        </ul>
        <p>
          O banimento bloqueia a conta e o e-mail usado, que fica registrado apenas para impedir um novo
          cadastro. Se achar que foi um engano, fale com o contato abaixo.
        </p>

        <h2 className={H2}>5. Denúncias</h2>
        <p>
          Qualquer pessoa logada pode denunciar um perfil público. Só o administrador vê a denúncia, com o
          usuário de quem denunciou, o motivo e a data. Depois de resolvida, ela é apagada em no máximo 30 dias.
          Denunciar de má-fé também é motivo de suspensão.
        </p>

        <h2 className={H2}>6. Conteúdo, links e imagens</h2>
        <p>
          O que você escreve e registra é de sua responsabilidade. Você só deve apontar imagens (foto, banner,
          capas) que tenha direito de exibir; o site guarda o endereço da imagem, não o arquivo. Capas e nomes de
          títulos pertencem às editoras e aparecem só como referência para organizar coleções. Se algo seu estiver
          sendo usado indevidamente, avise e removemos.
        </p>
        <p>
          O catálogo e as sugestões são curados pelo administrador, que pode aceitar, alterar ou recusar qualquer
          sugestão.
        </p>

        <h2 className={H2}>7. Disponibilidade e responsabilidade</h2>
        <p>
          O serviço é oferecido como está, de graça e sem garantia de disponibilidade. Pode mudar, ficar fora do
          ar ou ser encerrado; nesse caso avisamos e você poderá baixar seus dados antes. Não nos responsabilizamos
          por perdas decorrentes de indisponibilidade, mas guardamos seus dados com cuidado.
        </p>

        <h2 className={H2}>8. Mudanças nestes termos</h2>
        <p>
          Podemos atualizar estes termos. Mudanças relevantes serão avisadas no site, e continuar usando depois
          do aviso significa aceitar a nova versão. A data da versão fica no topo desta página.
        </p>

        <h2 className={H2}>9. Lei aplicável e contato</h2>
        <p>
          Estes termos seguem as leis do Brasil. Dúvidas, denúncias fora do site, pedidos sobre seus dados ou
          contestação de banimento:{" "}
          {CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a> : "[e-mail de contato a definir]"}.
        </p>
      </article>
    </div>
  );
}
