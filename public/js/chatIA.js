
document.addEventListener("DOMContentLoaded", () => {
    const formulario = document.getElementById("chat-form");
    const campoMensagem = document.getElementById("chat-input");
    const areaMensagens = document.getElementById("chat-mensagens");
    const botaoEnviar = document.getElementById("chat-enviar");


    if (!formulario || !campoMensagem || !areaMensagens || !botaoEnviar) {
        console.error("Elementos do chat não encontrados.");
        return;
    }

        campoMensagem.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            formulario.requestSubmit()
        }
    })


    function adicionarMensagem(texto, tipo) {
        const mensagem = document.createElement("div");
        mensagem.classList.add("mensagem", tipo);

        if (tipo === "mensagem-ia") {
            const avatar = document.createElement("div");
            avatar.classList.add("mensagem-avatar");

            const imagem = document.createElement("img");
            imagem.src = "/img/Corvo.png";
            imagem.alt = "Udi";

            avatar.appendChild(imagem);
            mensagem.appendChild(avatar);
        }

        const conteudo = document.createElement("div");
        conteudo.classList.add("mensagem-conteudo");
        if (tipo === "mensagem-ia") {
            const html = marked.parse(texto)
            conteudo.innerHTML = DOMPurify.sanitize(html)
        } else {
            conteudo.textContent = texto
        }

        mensagem.appendChild(conteudo);

        areaMensagens.insertBefore(mensagem, formulario);

        areaMensagens.scrollTop = areaMensagens.scrollHeight;

        return mensagem;
    }


    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const texto = campoMensagem.value.trim();

        if (!texto) return;

        adicionarMensagem(texto, "mensagem-usuario");

        campoMensagem.value = "";
        campoMensagem.focus();

        botaoEnviar.disabled = true;
        campoMensagem.disabled = true;

        const mensagemCarregamento = adicionarMensagem(
            "O Udi está pensando...",
            "mensagem-ia"
        );

        try {
            const resposta = await fetch("/api/ia/chat", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    mensagem: texto
                })
            });

            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem || "Não foi possível obter uma resposta."
                );
            }

            mensagemCarregamento.querySelector(
                ".mensagem-conteudo"
            ).innerHTML = DOMPurify.sanitize(
                marked.parse(dados.resposta)
            )

        } catch (erro) {
            mensagemCarregamento.querySelector(
                ".mensagem-conteudo"
            ).textContent = "Não consegui responder agora. " + erro.message;

            console.error("Erro no chat:", erro);

        } finally {
            botaoEnviar.disabled = false;
            campoMensagem.disabled = false;
            campoMensagem.focus();

            areaMensagens.scrollTop = areaMensagens.scrollHeight;
        }
    });

    campoMensagem.addEventListener("input", () => {
        campoMensagem.style.height = "auto";
        campoMensagem.style.height =
            Math.min(campoMensagem.scrollHeight, 150) + "px";
    });
});
