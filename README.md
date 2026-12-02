# Visualização do CRUD em bytes — TP4 AEDS III

Página web que mostra, byte a byte, as operações de inclusão, alteração, exclusão e busca de usuários em um arquivo, indexado por uma Tabela Hash Extensível. Projeto extensionista desenvolvido como quarto trabalho prático da disciplina de Algoritmos e Estruturas de Dados III — PUC Minas.

---

## Participantes

| Nome                       | GitHub      |
|----------------------------|-------------|
| Arthur De Pinho De Almeida | imartzz     |
| Rafael Cardoso Machado     | icm3333     |
| Pedro Henrique Debs Rabelo | —           |
| Artur Otoni Senna Luz      | ArturSenna  |

---

## Plano de atividades para o APC

**Objetivos.** Permitir que os alunos acompanhem como a inclusão, a consulta, a alteração e a exclusão afetam os bytes de um arquivo armazenado no navegador. Demonstrar essas operações em uma captura de tela com narração, de até três minutos. Avaliar a utilidade e a usabilidade da página com pelo menos dez alunos de cursos de computação e apresentar os resultados no APC.

**Público-alvo.** Alunos de cursos de informática, especialmente os que cursam AEDs III e precisam visualizar como registros e índices são organizados em arquivo.

**Beneficiários diretos estimados.** Cerca de 35 alunos de Ciência da Computação, conforme a estimativa sugerida no plano. A avaliação registrada em 30/11/2026 reuniu dez respostas.

| Atividade | Período previsto | Trabalho previsto |
|---|---|---|
| 1. Construção da visualização | 16/10/2026 a 17/11/2026 | Implementar as quatro operações e destacar os campos de cada registro no arquivo. |
| 2. Avaliação de usabilidade | 18/11/2026 a 01/12/2026 | Aplicar o roteiro e recolher as avaliações de utilidade e usabilidade. |
| 3. Elaboração do relatório | 02/12/2026 a 15/12/2026 | Consolidar os resultados, documentar a intervenção e entregar o relatório no APC. |

**Resultados e observações para o APC.** Nas dez respostas, todos relataram concluir as quatro tarefas. Oito conseguiram incluir, consultar e excluir sem ajuda, considerando cada tarefa separadamente. Na alteração, seis concluíram sem ajuda e quatro precisaram de auxílio. Nove concordaram que conseguiram identificar os limites dos registros e sete concordaram que a visualização ajudou a compreender a lápide de exclusão. A partir desses resultados, propomos destacar o endereço anterior e o atual após a alteração e explicar o marcador de exclusão ao lado do registro.

---

## Vídeo de demonstração

[Assistir à demonstração do CRUD (1min29s)](https://www.youtube.com/watch?v=HhAc0pp62bY)

---

## Sobre o sistema

A página permite cadastrar, buscar, alterar e excluir **usuários**, a mesma entidade do TP1 (`idUsuario`, `nome`, `email`, `hashSenha`, `perguntaSecreta` e `hashRespostaSecreta`). Ao lado do formulário, ela mostra o conteúdo do arquivo de dados e do índice, um byte por célula, com uma cor para cada campo. Assim, quem usa a página vê exatamente quais bytes cada operação lê ou grava.

Os dados **não** são guardados como um vetor de objetos. O único armazenamento são três vetores de bytes, cada um representando um arquivo, gravados no navegador pela API **LocalStorage**:

| Chave no LocalStorage | Conteúdo |
|---|---|
| `aed3.tp4.usuarios.db` | Arquivo de dados com os registros dos usuários |
| `aed3.tp4.usuarios.hash.diretorio` | Diretório da Tabela Hash Extensível |
| `aed3.tp4.usuarios.hash.cestos` | Cestos da Tabela Hash Extensível |

Todas as conversões entre tipos e bytes (`int`, `short`, `byte` e `String`) usam a biblioteca `ByteStream.js`, que está na pasta `KutovaConversoes/`.

O sistema também segue as regras do TP1:

- o email é único: a inclusão e a alteração são bloqueadas se o email já existir;
- a senha não é guardada, só o hash SHA-256 dela;
- a resposta secreta também é guardada como hash SHA-256, depois de remover os acentos e passar para minúsculas;
- o `idUsuario` é gerado automaticamente e nunca muda, mesmo quando o email é alterado.

---

## Como executar

Não há instalação nem servidor. Basta abrir o arquivo `index.html` em um navegador atual (Chrome, Edge ou Firefox).

Para começar com dados, clique em **Carregar exemplos**. O botão **Apagar tudo** remove os três vetores do LocalStorage.

---

## Formato dos arquivos

### Arquivo de dados (`usuarios.db`)

```
[cabeçalho][registro][registro]...
```

| Parte | Tipo | Tamanho | Conteúdo |
|---|---|---|---|
| Cabeçalho | `int` | 4 bytes | Último `idUsuario` usado |
| Lápide | `byte` | 1 byte | `0` = válido, `1` = excluído |
| Tamanho | `short` | 2 bytes | Quantidade de bytes dos dados do registro |
| `idUsuario` | `int` | 4 bytes | Identificador sequencial |
| `nome` | `String` | 2 + N bytes | 2 bytes de comprimento e o texto em UTF-8 |
| `email` | `String` | 2 + N bytes | Idem |
| `hashSenha` | `String` | 2 + 64 bytes | SHA-256 da senha, em hexadecimal |
| `perguntaSecreta` | `String` | 2 + N bytes | Texto da pergunta |
| `hashRespostaSecreta` | `String` | 2 + 64 bytes | SHA-256 da resposta normalizada |

### Tabela Hash Extensível

| Vetor | Formato |
|---|---|
| Diretório | `[profundidade global p: int]` seguido de 2^p ponteiros (`int`) com o endereço de cada cesto |
| Cestos | Cestos de tamanho fixo (40 bytes), um após o outro: `[profundidade local: int][quantidade: int]` e 4 pares `[chave: int][endereço no arquivo: int]` |

A chave é o `hashCode` do email, calculado como o `String.hashCode()` do Java. A posição no diretório são os *p* bits menos significativos da chave. A tabela começa com profundidade global 1: dois ponteiros e dois cestos vazios.

---

## Estrutura do código

O projeto usa apenas HTML, CSS e JavaScript, sem frameworks. Cada arquivo `.js` define um módulo, e os módulos `Arquivo` e `HashExtensivel` contêm as classes que manipulam os bytes.

| Arquivo | Módulo / classe | Responsabilidade |
|---|---|---|
| `KutovaConversoes/ByteStream.js` | `ByteStream` | Conversão entre tipos e bytes |
| `js/util.js` | `Util` | Concatenação de vetores de bytes, SHA-256, normalização de texto e conversão para o LocalStorage |
| `js/arquivo.js` | classe `ArquivoDados` | Arquivo de dados: cabeçalho, lápide, inclusão, leitura, alteração e exclusão de registros |
| `js/hash.js` | classe `Hash` | Tabela Hash Extensível: busca, inserção, divisão de cestos, duplicação do diretório e remoção |
| `js/crud.js` | `Crud` | Junta o arquivo e o índice, valida os dados, garante o email único e grava no LocalStorage |
| `js/visual.js` | `Visual` | Desenha os vetores de bytes como grades coloridas, em hexadecimal ou decimal |
| `js/app.js` | — | Liga os formulários e botões às operações |
| `index.html` / `styles.css` | — | Estrutura e aparência da página |

---

## Telas do sistema

### Tela inicial

Formulário e busca à esquerda; arquivo de dados e Tabela Hash Extensível à direita. Cada campo tem uma cor, e a legenda fica no topo de cada painel. Ao passar o mouse sobre um byte, aparecem a posição dele, o campo e o valor.

![Tela inicial](https://raw.githubusercontent.com/icm3333/TP4/main/docs/screenshots/01_tela_inicial.png)

---

### Inclusão

O novo registro é gravado no fim do arquivo, e o último id do cabeçalho é atualizado. Os bytes gravados na operação ficam com contorno amarelo. No índice, o par (chave, endereço) é inserido no cesto correspondente.

![Inclusão de usuário](https://raw.githubusercontent.com/icm3333/TP4/main/docs/screenshots/02_inclusao.png)

---

### Busca por email

A busca passa pela Tabela Hash Extensível e lê o registro direto pelo endereço, sem percorrer o arquivo. O resultado mostra o id, o nome e o endereço do registro, e os bytes lidos ficam destacados.

![Busca por email](https://raw.githubusercontent.com/icm3333/TP4/main/docs/screenshots/03_busca.png)

---

### Alteração

Os botões **Alterar** e **Excluir** ficam no título de cada registro. Na imagem, o nome ficou maior e os novos dados não cabiam no espaço do registro. Por isso o registro antigo foi marcado como excluído e o novo foi gravado no fim do arquivo, com o mesmo id.

![Alteração de usuário](https://raw.githubusercontent.com/icm3333/TP4/main/docs/screenshots/04_alteracao.png)

---

### Email duplicado

A inclusão é bloqueada quando o email já existe, e a página mostra uma mensagem de erro.

![Email duplicado](https://raw.githubusercontent.com/icm3333/TP4/main/docs/screenshots/05_email_duplicado.png)

---

### Exclusão

A exclusão é lógica: só o byte da lápide muda para `1`. O registro continua no arquivo, aparece riscado e o par correspondente é removido do cesto.

![Exclusão de usuário](https://raw.githubusercontent.com/icm3333/TP4/main/docs/screenshots/06_exclusao.png)

---

### Tabela Hash Extensível

Depois de várias inclusões, o diretório cresceu para profundidade global 3 (8 ponteiros) e há 4 cestos. Cada caixa do diretório mostra os bits da posição e o cesto para onde aponta. As posições livres dos cestos aparecem em cinza.

![Tabela Hash Extensível](https://raw.githubusercontent.com/icm3333/TP4/main/docs/screenshots/07_hash_extensivel.png)

---

### Modo decimal

O botão **HEX / DEC** alterna a exibição dos bytes entre hexadecimal sem sinal (`00` a `FF`) e decimal com sinal, como o `byte` do Java (`-128` a `127`).

![Modo decimal](https://raw.githubusercontent.com/icm3333/TP4/main/docs/screenshots/08_modo_decimal.png)

---

## Operações especiais

### Exclusão lógica com lápide (`ArquivoDados.excluir`)

O registro não é apagado do vetor. O primeiro byte dele, a lápide, é gravado com `ByteStream.writeByte(1)`, e as leituras passam a ignorá-lo. O par do email é removido do cesto da Tabela Hash.

### Alteração no lugar ou no fim do arquivo (`ArquivoDados.atualizar`)

O indicador de tamanho guarda o espaço reservado para o registro.

- **Se os novos dados couberem**, eles são gravados no mesmo endereço, e a sobra é zerada (aparece em cinza como "sem uso").
- **Se não couberem**, o registro antigo é marcado como excluído e o novo é gravado no fim do arquivo. O endereço é então atualizado no índice (`Hash.alterarPar`).
- **Se o email mudar**, a chave antiga é removida da Tabela Hash e a nova é inserida.

### Tabela Hash Extensível (`Hash.inserir`, `Hash.dividirCesto`, `Hash.duplicarDiretorio`)

- **Cesto cheio, com profundidade local menor que a global:** o cesto é dividido. Os pares são separados pelo próximo bit da chave, um novo cesto é criado no fim do vetor de cestos e os ponteiros correspondentes do diretório passam a apontar para ele.
- **Cesto cheio, com profundidade local igual à global:** o diretório é duplicado antes da divisão. A posição `i + 2^p` recebe uma cópia do ponteiro `i`.

### Colisões de `hashCode` (`Crud.localizar`)

Emails diferentes podem ter a mesma chave. Por isso a busca no índice devolve todos os endereços com aquela chave, e o sistema lê cada registro para conferir o email.

### Operações atômicas (`Crud.operar` e `Crud.salvar`)

Se uma operação falhar no meio (por exemplo, ao trocar para um email que já existe), os vetores são recarregados do LocalStorage e nada é gravado. Se o LocalStorage ficar sem espaço durante a gravação, as chaves já gravadas voltam ao valor antigo, para que o arquivo de dados e o índice nunca fiquem em versões diferentes.

### Normalização da resposta secreta (`Util.normalizar`)

Antes do SHA-256, a resposta perde os acentos e passa para minúsculas. Assim, "Belo Horizonte" e "belo horizonte" geram o mesmo hash.

---

## Avaliação com usuários

Em 30/11/2026, o formulário reunia 10 respostas. Nove respondentes declararam estar cursando AEDs III e um já havia cursado a disciplina. Todos se enquadraram no perfil solicitado. Cada pessoa registrou o resultado das quatro tarefas e avaliou oito afirmativas. O campo de comentário opcional recebeu zero respostas.

[Abrir a aplicação](https://icm3333.github.io/TP4/) · [Consultar o roteiro e o questionário](https://docs.google.com/forms/d/e/1FAIpQLSdYevwagZ_penjfKQ9ovn2iPfQjduc4lBc3bwQfZwbU4DIe4Q/viewform)

### Roteiro aplicado

1. Incluir Ana Lima com o e-mail `ana.lima@example.org`, a senha fictícia `Teste123`, a pergunta “Qual é a cor?” e a resposta “Azul”.
2. Buscar o e-mail, conferir o nome e anotar o endereço indicado por `@`.
3. Alterar o nome para Ana e salvar. Alterar novamente para Ana Lima Ferreira e comparar os endereços e os bytes destacados nas duas gravações.
4. Excluir o cadastro, repetir a busca pelo e-mail e observar como o registro aparece no arquivo.

### Realização das tarefas

| Tarefa | Concluí sem ajuda | Concluí com ajuda | Tentei e não concluí | Não tentei |
|---|---:|---:|---:|---:|
| Incluir | 8 | 2 | 0 | 0 |
| Consultar | 8 | 2 | 0 | 0 |
| Alterar | 6 | 4 | 0 | 0 |
| Excluir | 8 | 2 | 0 | 0 |

### Utilidade e usabilidade

Os itens 1 a 4 avaliam a utilidade para compreender o arquivo. Os itens 5 a 8 avaliam a usabilidade. A escala vai de 1 (discordo totalmente) a 5 (concordo totalmente), com 3 como resposta neutra. Cada coluna numérica mostra a quantidade de respostas naquela nota. A média de cada afirmativa corresponde à soma das dez notas dividida por dez.

| Item | Afirmativa do formulário | 1 | 2 | 3 | 4 | 5 | Média |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | As cores me ajudaram a identificar os bytes de cada campo. | 0 | 0 | 1 | 6 | 3 | 4,2 |
| 2 | Consegui distinguir onde um registro começa e termina no arquivo. | 0 | 0 | 1 | 5 | 4 | 4,3 |
| 3 | Comparar os endereços me ajudou a entender o que acontece quando um registro aumenta de tamanho. | 0 | 0 | 2 | 4 | 4 | 4,2 |
| 4 | A visualização me ajudou a entender a função da lápide após a exclusão. | 0 | 0 | 3 | 3 | 4 | 4,1 |
| 5 | Encontrei com facilidade o comando de que precisava em cada tarefa. | 0 | 0 | 2 | 5 | 3 | 4,1 |
| 6 | Os rótulos dos campos deixaram claro quais dados eu deveria digitar. | 0 | 0 | 2 | 4 | 4 | 4,2 |
| 7 | As mensagens da aplicação deixaram claro o resultado de cada operação. | 0 | 0 | 1 | 5 | 4 | 4,3 |
| 8 | Consegui usar a aplicação pela primeira vez sem ajuda de outra pessoa. | 0 | 0 | 1 | 5 | 4 | 4,3 |

### Interpretação

Os dez respondentes relataram ter concluído as quatro tarefas. A alteração exigiu ajuda em quatro dos dez casos, o dobro do registrado em cada uma das demais operações. Como essa tarefa envolvia duas edições e a comparação entre endereços, uma melhoria a testar é mostrar, após salvar, o endereço anterior e o atual lado a lado.

Nove dos dez respondentes concordaram que conseguiram distinguir os limites de um registro, e nove consideraram claras as mensagens da aplicação. A função da lápide teve sete avaliações favoráveis e três neutras. Uma explicação curta junto ao registro excluído poderia relacionar o byte da lápide ao resultado da busca pelo e-mail. Essas sugestões decorrem das respostas fechadas; os participantes não descreveram dificuldades em texto livre.

---

## Checklist do enunciado

**1. A página web com a visualização interativa do CRUD de produtos foi criada?**
> **Sim.** A página implementa as quatro operações para a entidade do TP1 e exibe os arquivos de dados e de índice byte a byte.

**2. Há um vídeo de até 5 minutos demonstrando o uso da visualização?**
> **Sim.** A demonstração de 1min29s apresenta as quatro operações.

**3. O trabalho foi criado apenas com HTML, CSS e JS?**
> **Sim.** Não há frameworks nem bibliotecas externas além da `ByteStream.js`, que também é JavaScript. A página abre direto no navegador, sem servidor.

**4. O relatório do trabalho foi entregue no APC?**
> **Sim.** O relatório do projeto foi entregue no APC em 01/12/2026 e está aguardando avaliação.

**5. O trabalho está completo e funcionando sem erros de execução?**
> **Sim, quanto à aplicação.** Foram testadas a inclusão, a busca, a alteração no lugar e com mudança de endereço, a troca de email, o bloqueio de email duplicado, a exclusão, a divisão de cestos com duplicação do diretório, a persistência ao recarregar a página e a alternância HEX/DEC. Não foram observados erros de execução.

**6. O trabalho é original e não a cópia de um trabalho de outro grupo?**
> **Sim.** Não foi realizada cópia de trabalho de outro grupo.

