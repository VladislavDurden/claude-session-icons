# Session Icons for Claude Code

Give every Claude Code session an emoji icon in front of its title, so a long sidebar of sessions is easy to scan at a glance.

![Session titles in a sidebar get emoji icons one by one; a new session gets its icon once its title appears](assets/demo.gif)

<sub>Illustration of the effect, not a screenshot of the app.</sub>

## How it works

- After Claude's first answer in a session, once the app has given the session a title, the mod asks Claude Haiku to pick **one** emoji that fits the topic (it reads the title and your first message).
- The emoji is put in front of the session title and remembered for that session.
- **The icon never changes after that.** If the app regenerates the title later, the same icon is put back. Nothing is re-picked.
- A title you renamed yourself is left alone. A title that already starts with an emoji keeps it as its icon.

Picking an icon is one short Haiku call per session.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install session-icons --marketplace VladislavDurden/claude-session-icons
```

From a shell:

```bash
claude plugin install session-icons --marketplace VladislavDurden/claude-session-icons
```

Answer `y` to add the marketplace, then pick the user scope. In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `VladislavDurden/claude-session-icons`, then **Add plugin**.

## Requirements

- The Claude desktop app (Code tab): the mod renames sessions through the app's own session tools. In a plain terminal session there is no sidebar, and the mod does nothing.
- If you set a session's title yourself, the app may ask you once to approve the title with the icon.

## Development

```bash
claude plugin validate .
claude plugin test .
```

## License

MIT
