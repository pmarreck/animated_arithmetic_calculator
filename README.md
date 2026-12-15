# Math Pop!

[Play Math Pop!](https://pmarreck.github.io/animated_arithmetic_calculator/)
An animated calculator for ages 5 to 7.

Use the keypad or type a problem. Try `2 + 3 × 4` and see which blocks move first.
Tap a sign between numbers to trade places. Tap Replay to watch again.
Sound starts with your first interaction.

Try `100 + 1`, then `1,000` and `88 × 64`. Watch the boxes shrink, listen
for a deeper thud as the groups land and zoom in to see their faces.
The grid shows individual units up to a million. Larger quantities use
place values.

Tap the dice for a surprise. About one in three problems has two operations.
The default limit is 10. Choose a range up to 1,000,000 in Settings and
optionally apply it to typed math too. Turn on **Negative numbers** and try
`3 − 5` to see three pairs cancel and two hollow blocks remain.

The down arrow next to the gear shows how to install the app on iPhone,
iPad and Android. Open it online once to save the files for offline play.
Settings are saved in this browser when local storage is available.
Updates download automatically. If you see a dot on the gear, open Settings
and tap **Restart to update** when you finish your problem. You can also
check for updates there.

Settings include fractions, decimals, parentheses, animation speed, reduced motion
and two ways to picture multiplication. Press Esc to clear and Backspace to edit.
Use the zoom buttons or pinch to zoom. Drag to pan and press F to fit.

This repository holds the GitHub Pages distribution in `docs/`. The site uses
WebAssembly and runs entirely in the browser. The local Fredoka font ships
with its [license](docs/OFL.txt). Run `./test` with Nix on Linux x86-64 to
verify the distribution and exercise the shipped arithmetic module.
