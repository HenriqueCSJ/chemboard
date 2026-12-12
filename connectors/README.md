# Connect an AI assistant to ChemBoard

The ChemBoard companion connects the open board to MCP clients and to the in-board assistant. Use your chat client to read, draw, and control presentations, or press **J** in ChemBoard and choose a model configured on the companion.

This guide covers ChemBoard [v0.2.0-rc.1](../CHANGELOG.md) and companion **1.0.0**. The board supplies its own tool catalog at pairing, so a different app build can expose different tools through the same companion.

[Application guide](../README.md) · [Configuração em português](#resumo-em-português) · [Script reference](../docs/scenes.md) · [Tool catalog](#board-capabilities) · [Example calls](#example-calls)

| What you want to use | Connection |
| --- | --- |
| ChatGPT on the web | [Secure MCP Tunnel](#chatgpt-on-the-web) with custom MCP and write permissions in your workspace |
| Claude Desktop, Claude Code, Codex, VS Code or Cursor | [Local MCP over stdio](#local-mcp-clients) |
| An MCP client that accepts a URL and bearer token | [Loopback Streamable HTTP](#loopback-mcp-over-http) |
| An agent in a browser that supports WebMCP | [WebMCP](#browser-agents-with-webmcp) |
| OpenAI, Claude, Gemini, Ollama or a compatible model inside ChemBoard | [Optional model APIs](#use-a-model-inside-the-board) |

## Prepare the companion

1. Clone or download the ChemBoard repository and open a terminal in its `connectors/` directory. Use Node.js 20.19 or later.
2. Run `npm ci`.
3. Copy [`.env.example`](.env.example) to `.env`. Generate a pairing token with the command below and set `CHEMBOARD_PAIR_TOKEN` in `.env` to the output. The file is gitignored. Keep it on the computer running the companion. Pairing tokens are 24–128 characters and use ASCII letters, digits, underscores or hyphens. Provider keys are optional for MCP.

~~~sh
node -p "require('node:crypto').randomBytes(24).toString('base64url')"
~~~

To run the companion yourself for the in-board assistant or an HTTP client, use this command.

~~~sh
node --env-file=.env chemboard-bridge.mjs
~~~

For a stdio client or tunnel, let that client launch the companion as shown below. Run one companion per port. To use a different port, set `CHEMBOARD_PORT` in `.env` and use that value in the browser address and pairing settings. Choose a port from 1024 to 65535 for browser pairing.

## Pair the board

1. Open `http://127.0.0.1:8765/` on the computer running the companion. Use your configured port if you changed `CHEMBOARD_PORT`.
2. Press **J** and select **Set up connection**, or open **Preferences → AI agents**. Enter the token from `.env` and choose **Connect**.
3. Keep the paired board open. One tab can be paired per companion. Choose **Disconnect** before pairing another tab. ChemBoard keeps the token in the tab’s memory, so a page refresh requires pairing again.

You can also pair the published board if your browser permits local-network access. If the browser blocks it, select **Open local board** in the connector settings. To use MCP with a board opened directly from a single HTML file (`file://`), first export the board JSON and reopen it on the companion’s loopback page. The loopback page, the published site and a local file can have separate browser storage. [Published ChemBoard](https://henriquecsj.github.io/chemboard/)

**Teaching from a tablet.** The address `127.0.0.1` always points to the device you are using. To prepare a lesson on a computer and present it on a separate tablet, use **Save board (.json)** on the computer and **Open board…** on the tablet. Leave **Include editable scripts** checked to keep the source. The [tablet and clicker controls](../docs/classroom.md) work independently of MCP.

## Local MCP clients

Configure a **stdio** MCP server with the command `node` and the three arguments below. Replace the two paths with absolute paths on your computer. Forward slashes also work in Windows JSON.

~~~json
{
  "mcpServers": {
    "chemboard": {
      "command": "node",
      "args": [
        "--env-file=/absolute/path/chemboard/connectors/.env",
        "/absolute/path/chemboard/connectors/chemboard-bridge.mjs",
        "--stdio"
      ]
    }
  }
}
~~~

- **Claude Desktop and Claude Code.** Use the local MCP configuration. Claude Code supports a project `.mcp.json`. Restart or reconnect the client and pair the board. [Claude Desktop guide](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop) · [Claude Code guide](https://code.claude.com/docs/en/mcp)
- **Codex.** Run the command below with your paths, then open or restart the local Codex session and pair the board. [Codex MCP guide](https://developers.openai.com/codex/mcp)
- **VS Code or Cursor.** Add a local stdio server in your client’s MCP settings using the same command and arguments. [VS Code MCP guide](https://code.visualstudio.com/docs/agents/run/manage-mcp-servers)

~~~sh
codex mcp add chemboard -- node "--env-file=/absolute/path/chemboard/connectors/.env" "/absolute/path/chemboard/connectors/chemboard-bridge.mjs" --stdio
~~~

Once the board is paired, refresh tool discovery in the client. Try asking “Use ChemBoard to tell me the name of the current page,” then “Add a text label that says ‘MCP connected’.”

## ChatGPT on the web

Use OpenAI’s **Secure MCP Tunnel** to reach the companion on your machine. Configure `tunnel-client` to run the same `node` command and arguments as the local stdio example, including `--stdio`. Start the tunnel client, open and pair the board, then in ChatGPT choose **Plugins → Add custom MCP server** and select **Tunnel** as the connection. Associate the tunnel with the intended workspace. Platform tunnel permissions and ChatGPT workspace permissions both apply. [Secure MCP Tunnel setup](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) · [ChatGPT custom MCP setup](https://developers.openai.com/api/docs/guides/custom-mcp-server)

Claude’s hosted custom connectors use a remotely reachable HTTPS server. For the loopback companion, use a local Claude client over stdio or a Claude model within ChemBoard. [Claude remote connector requirements](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

## Loopback MCP over HTTP

Run the companion yourself, pair the board, and configure your client for **Streamable HTTP** at `http://127.0.0.1:8765/mcp`. Set the `Authorization` header to `Bearer YOUR_PAIRING_TOKEN`. The endpoint listens on the same machine and handles stateless JSON `POST` requests. Refresh the tool list after pairing or disconnecting, since a client can cache discovery results.

## Browser agents with WebMCP

If the browser offers `document.modelContext` or `navigator.modelContext` with `registerTool`, ChemBoard registers the same board operations under names prefixed with `lousa_`. View registration status in **Preferences → AI agents → Browser agents (WebMCP)**. WebMCP executes board operations in the browser using its agent permissions. Browser agents can use this path without the Node companion or a pairing token.

## Board capabilities

This version of ChemBoard registers **81 MCP tools**. Use the paired board’s `tools/list` response for the JSON schemas and required arguments. Start with `get_board` to read world coordinates, object IDs, the selection, lock owners, and drawing defaults. Page, table row, table column and camera stop indices are zero-based. The world x-axis points right and the y-axis points down.

| Task | Tools |
| --- | --- |
| Inspect the board and its pages | `get_board`, `get_board_image`, `list_pages` |
| Navigate and manage pages | `go_to_page`, `add_page`, `rename_page`, `delete_page`, `clear_page`, `fit_view`, `undo`, `redo` |
| Inspect elements and molecular geometry | `element_info`, `vsepr`, `show_3d` |
| Draw and edit Lewis structures | `insert_structure`, `add_atom`, `connect`, `update_atom`, `update_bond`, `electron_action`, `fill_lone_pairs`, `formal_charges`, `optimize_geometry` |
| Draw carbon chains, saturated bonds and rings | `add_carbon_chain`, `complete_hydrogens`, `hydrogenate`, `add_ring`, `ring_resonance` |
| Add a metallic lattice model | `metallic`, `update_metallic_sea` |
| Add or edit formatted text and equations | `add_text`, `update_text` |
| Add tables, charts, sliders or particles | `add_table`, `table_set`, `add_chart`, `set_chart_parameters`, `add_particle_model` |
| Add and control media and links | `add_image`, `add_link`, `media` |
| Draw and edit board objects | `add_arrow`, `add_shape`, `add_ink`, `rotate_objects`, `set_object_lock`, `highlight`, `move_objects`, `delete_objects`, `set_color`, `select`, `point_at` |
| Work with atomic orbitals and orbital overlap | `add_orbital`, `atom_orbitals`, `open_orbital_viewer`, `add_interacting_orbitals` |
| Create and edit molecular orbital diagrams | `get_mo_diagram`, `add_mo_diagram`, `mo_add_level`, `mo_update_level`, `mo_remove_level`, `mo_fill`, `mo_link`, `mo_gap`, `mo_configure`, `mo_scale` |
| Create and edit periodic tables | `add_periodic_table`, `update_periodic_table` |
| Change board settings or open examples | `set_board`, `load_example`, `list_lectures`, `insert_lecture` |
| Inspect, set up or run a presentation | `get_presentation`, `add_camera_stop`, `go_to_camera_stop`, `set_step`, `present_steps` |
| Animate a reaction or act on mechanism arrows | `set_transformation`, `run_mechanism` |
| Read, write and apply a Page script | `get_page_script`, `set_page_script`, `name_objects` |

### Working with the tools

- `get_board` lists up to 400 objects by default or 2,000 with `{"detail":"full"}`. Check `truncated` and the object counts on crowded pages. `get_board_image` returns a still PNG, or an empty result if there is no content. The default longest-side limit is 1,024 pixels, adjustable with `max_size` from 128 to 2,048. `selection_only: true` uses the current selection if one exists. Inspect live playback with `get_presentation`.
- `add_shape` accepts exact forms such as `circle`, `square` and `equilateral_triangle`. Set `fill` to `none`, `soft` or `solid`. For independent fill and border colors or opacity, use [Page scripts](../docs/scenes.md#animate-fill-and-border). Color arguments accept pen names `p0` through `p7` and hex values with 3, 4, 6 or 8 digits.
- `add_ink` accepts optional smoothing, pressure samples and shape recognition. Set defaults with `set_board` using `pen_smoothing`, `shape_recognition` and `constrain_shapes`.
- `add_carbon_chain` accepts 2–80 carbons. `complete_hydrogens` fills open valences while keeping bond orders. The legacy `hydrogenate` tool lowers selected non-aromatic C=C/C≡C bond orders and completes H on those carbons. The editor’s **Remove H** action has a different purpose and is available in the board UI.
- `add_periodic_table` sets a property or family with `color_by`. Use `update_periodic_table` to change the property, emphasize a cell, or extract a movable tile.
- `load_example` inserts a new seven-scene copy of **Química em movimento**, preserves the existing board, and returns its opening page index. To reopen an existing copy, use `insert_lecture` with the ID `quimica-em-movimento`.
- `list_lectures` reports built-in IDs, existing pages and related `activities`. `insert_lecture` adds pages after the current page or scene sequence and returns to an existing copy unless `another_copy` is true.
- `set_transformation` maps existing reactants to products. Supply `arrow_id` or pass `reactant_ids` and `product_ids` as arrays of **atom IDs**. Inspect `atoms_mapped`, `balanced` and `unbalanced` before presenting. These results describe the atom mapping. For coefficient suggestions, charge checks and layout, select the arrow on an unscripted page and choose **Animate reaction**.

The current catalog exposes a subset of the editor. Use the board UI for **Align** and distribution, the calculator, the intermolecular interaction panel, visual morph editing and 2D-to-3D morph creation. Use `show_3d` to open a VSEPR-based view from a drawn molecule. Use `set_transformation` for a drawn 2D reaction. The Page script tools operate on the active page. Open **Menu → Animation script…** for multi-scene `.chemboard` files.

### Controlling playback

1. Read `get_presentation`. The response includes the current page, saved `stops`, available `positions`, `object_steps`, `active`, `paused` and `speed`. Each position has an `index`, `stop` and `step`. Step 0 is the opening at that stop. A page with no saved views has an implicit stop 0. The **Present** toolbar counts positions from 1, so the opening of a page with one reveal is position 1 of 2 on screen and index 0 in the API.
2. On an unscripted page, `set_step` accepts `appear`, `disappear`, `animate` or `clear`. For a whole molecule, include the bond IDs as well as the atom IDs. Omit `step` for the next free step at the chosen stop. `animate` plays an object's built-in effect. `clear` removes the animation assignments on those objects.
3. Use `present_steps` with `start` on a page with steps, then `next` or `previous`. Use `go_to_camera_stop` with `index` and an optional `step` for a saved view. Read `get_presentation` again when crossing a page boundary. `stop` leaves playback.

For a live class, the teacher can choose **Menu → Present** on the board, including on static pages. **Set up clicker…** and **Present** are board controls. The MCP action `start` restarts the step timeline of the active page. [Presenting from a tablet or remote](../docs/classroom.md)

### Example calls

In a paired scratch board, call `get_board` with `{}` to read the active page name. Call `add_text` with these arguments to add an editable label.

~~~json
{"text":"MCP connected"}
~~~

For a script-driven animation, read `get_page_script` first. It returns `script`, `names` and `reference`. An empty script can also mean a shared board was saved without editable source. Check `get_presentation` for existing cues. To animate an existing molecule, use `name_objects` to give the atoms and bonds one name. Send the complete source to `set_page_script`. This example applies and presents one step.

~~~json
{
  "script": "page \"MCP demo\"\ntext label \"Ready\" at 120 160 size 50\nstep \"Show the label\"\nwrite label",
  "present": true
}
~~~

Check the returned `steps` count and any `warnings`. Here `present: true` opens at position 0. Call `present_steps` with `{"action":"next"}` and check that `get_presentation` reports `step: 1`. Send `{"action":"previous"}` to return to the opening or `{"action":"stop"}` to exit.

An invalid script reports the line and preserves the page. Reapplying a valid script rebuilds objects created by the previous one. A manual duplicate made with **Ctrl+D** receives an independent name and survives reapplication. [Script objects and limits](../docs/scenes.md#compilation-limits)

## Permissions and troubleshooting

- The companion binds to `127.0.0.1`. It checks the browser origin and requires the token to pair the WebSocket or authorize HTTP calls. A stdio client gets access through the companion process it started. Leave the board paired only while you want the client to have access.
- Clients discover read-only, destructive and open-world annotations on tools. Client policies decide which calls require approval. The companion validates tool arguments against the paired board’s schema.
- **Undo** covers ordinary object edits, including `delete_objects` and applying a page script. Inserting a lecture and appending a camera stop are page operations outside object undo. Clearing manually authored stops in the board UI preserves cue order and supports **Undo**. Edit script-generated stops in their source.
- **Empty tool list.** Complete pairing and refresh tool discovery. After updating the app, reload the tab, pair it again and refresh the client.
- **Pairing rejected or waiting.** Check that the companion is running, that the token and port match, and that the tab opened from a supported origin. Disconnect another board before pairing a new tab.
- **Port already in use.** Reuse the running companion when connecting over HTTP, stop it before starting another client-managed copy, or choose a separate port.
- **No AI models listed in the board.** A paired companion can serve MCP without any model profile. Configure the required provider variables and restart the companion to use its models in the board.
- **Large or slow calls.** The bridge limits messages and HTTP request bodies to 16 MiB, accepts up to 512 tool definitions and uses a 60-second timeout for a board call. Client timeouts can be shorter. Inspect the board after cancellation before retrying an edit because completed changes remain.

## Use a model inside the board

The companion reads API keys and model IDs from `.env` or its server environment. **OpenAI**, **Anthropic**, and one compatible profile can be configured at the same time. Restart the companion after editing `.env`. Pair the board, press **J**, pick a provider, and ask for a drawing.

| Provider | Environment variables |
| --- | --- |
| OpenAI Responses API | `OPENAI_API_KEY`, `OPENAI_MODEL` |
| Anthropic Messages API | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` |
| OpenAI-compatible Chat Completions | `CHEMBOARD_COMPAT_URL`, `CHEMBOARD_COMPAT_MODEL`, and `CHEMBOARD_COMPAT_KEY` if required |

For **Gemini**, use `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`. For **Ollama**, use `http://127.0.0.1:11434/v1` and an installed model with tool support. Compatible URLs accept a `/v1` base or a full `/chat/completions` endpoint. Use HTTPS for remote endpoints. [Gemini compatibility](https://ai.google.dev/gemini-api/docs/openai) · [Ollama compatibility](https://docs.ollama.com/api/openai-compatibility)

On a Claude-hosted page that offers sampling, **Claude (hosted page)** also appears. Configure API access separately from ChatGPT or Claude account subscriptions. When you choose **Draw**, the selected model receives your request, a text summary of the active page, and recent requests and results from that session. It can receive additional text when it calls a board tool. The in-board assistant omits `get_board_image`.

The companion’s model adapters allow up to 8 rounds and 120 seconds per run, 8 calls per round and 24 calls overall. A single tool call can carry up to 65,536 characters of arguments. Use the board editors for longer scripts. **Stop** cancels remaining work. Use **Undo** to revert completed drawing edits.

## Resumo em português

1. Com Node.js 20.19 ou mais recente, abra a pasta `connectors/`, rode `npm ci` e copie `.env.example` para `.env`. Gere o código com o [comando no início deste guia](#prepare-the-companion) e preencha `CHEMBOARD_PAIR_TOKEN`. A conexão MCP funciona mesmo sem chaves de provedores de IA.
2. Para usar um modelo na própria lousa ou MCP por HTTP, rode `node --env-file=.env chemboard-bridge.mjs`. Para Claude Desktop, Claude Code ou Codex, configure o cliente com o comando e os argumentos do exemplo stdio e deixe o cliente iniciar o processo.
3. Abra `http://127.0.0.1:8765/`, pressione **J**, selecione **Configurar conexão**, cole o código e clique em **Conectar**. Mantenha essa aba aberta. Se estiver usando o HTML offline, salve o quadro em JSON e abra esse JSON no endereço local para parear.
4. Para ChatGPT na web, use **Secure MCP Tunnel** com o mesmo comando stdio. A disponibilidade das ferramentas de edição depende da sua conta e do workspace.
5. Para usar OpenAI, Claude, Gemini ou Ollama no painel **Assistente de IA**, configure as variáveis do provedor no `.env`, reinicie o conector e escolha o modelo.

Para conferir a conexão, peça ao cliente MCP o nome da página atual com `get_board`. Se a lista de ferramentas estiver vazia, confira o pareamento e atualize a lista no cliente. Só uma aba pode ficar pareada por conector. Refaça o pareamento se recarregar a página.

**Para animar uma página**, consulte `get_page_script` e `get_presentation`. Envie o roteiro completo com `set_page_script` e confira os avisos. Use `present_steps` com `start`, `next`, `previous` ou `stop` para percorrer os passos. Ligue átomos e ligações ao mesmo nome com `name_objects`. Para animar uma reação já desenhada, `set_transformation` aceita o ID da seta ou listas dos IDs dos átomos de cada lado. A sugestão de coeficientes e a montagem da página ficam em **Animar reação**. Compile aulas com várias cenas em **Menu → Roteiro de animação…**.

**Para levar a aula ao tablet**, salve o quadro JSON no computador e abra o arquivo no tablet. O endereço `127.0.0.1` aponta para o próprio dispositivo. Os comandos **Menu → Configurar passador…** e **Menu → Apresentar** funcionam sem conexão com o assistente.

[Lista de ferramentas](#board-capabilities) · [Guia da lousa](../docs/README.pt-BR.md) · [Roteiros](../docs/roteiros.pt-BR.md) · [Tablet e passador](../docs/aula.pt-BR.md)
