# Redline Ridge

![An orange sports car on the Golden Gate Bridge](art/share.jpg)

A 3D street racing game that runs in the browser. Pick one of five race cars and one of seven destinations, then race five rivals, outrun the police, take on the clock or just enjoy a free ride, by day or night.

| Destination | What you drive over, through or past |
|---|---|
| San Francisco | Golden Gate Bridge, Alcatraz, Transamerica Pyramid |
| New York | Brooklyn Bridge, Statue of Liberty, Empire State |
| London | Tower Bridge, Big Ben, London Eye, the Shard |
| Paris | Arc de Triomphe, Eiffel Tower, the Seine |
| Mumbai | Sea Link, Gateway of India |
| Swiss Alps | Matterhorn, chalets, a forest pass |
| Monument Valley | Red rock towers and a stone arch |

The routes are invented; the landmarks are placed along them for the best drive, not to match a map.

| Key | Action |
|---|---|
| W A S D or arrow keys | Drive |
| Space | Drift: tap while turning, then steer to hold the slide |
| Shift | Nitro, refilled by drifts, near misses and following traffic closely |
| S or ↓, held | Reverse once stopped |
| T | Put the car back on the road if stuck |
| C / M / P / R / F | Camera / sound / pause / restart / full screen |

Hard hits wreck the car: it spins, rolls, dents and sheds parts, and a damaged engine loses some power. If it lands on its wheels you drive on from where it stopped; if it lands on its roof you are put back on the road.

Orange ramps down the middle of the straights launch you up to 100 m, clean over traffic. Each jump scores points and refills nitro.

In a police chase, patrol cars ram you, pull alongside and box you in. The wanted level climbs from 1 to 5, bringing more cars, roadblocks and spike strips. Shove them into the barriers to take them out. Reaching the city limits is not enough to escape: you then have to get well clear of every patrol car and stay clear for a few seconds. Slow right down with police around you and you are busted.

Races and chases have three levels, Easy, Medium and Hard. Harder police drive faster, arrive sooner and try to spin you, send heavy units head-on, and call in a helicopter that makes you harder to lose. Harder levels pay more.

Every run earns cash. Spend it in the garage on the other four cars, and on engine, tyres, nitro and armour upgrades for each one. Progress is saved in the browser.

Free ride has no clock, rivals or police. At the end of the road you carry on from the start; choose End ride in the pause menu for a summary.

Phones get on-screen buttons and accelerate automatically. Steer with an arrow under each thumb, with an on-screen steering wheel, or by tilting the phone: pick one in the menu or when paused. On phones the game lowers its picture quality only when that makes it run faster, so it stays sharp in battery-saver mode. Game controllers work too. Speed units and the side of the road are picked from the player's region and can be changed in Settings.

At night the cars' headlights, street lamps, shop windows and the moon light the road.

The picture is drawn to match the screen's own pixels. If the computer or phone cannot keep up, the game draws a smaller picture and enlarges it with an edge-aware filter, then tries the sharper one again once things run smoothly. Settings has graphics level, motion blur, music and effects volume, and full screen.

**Play it: https://nishant7k.github.io/redline-ridge/**

To run it locally, open `index.html` in a browser. There is nothing to install or build. When you change a script or stylesheet, raise the `?v=` number in `index.html` so returning players get the new files.

Everything you see and hear is generated in code: textures, sky, cars, cities, trees, engine sound and music. Uses [three.js](https://threejs.org) (MIT) and the Khand font (SIL Open Font License). Licence files are in `vendor` and `fonts`.

Created by Nishant. [Connect on LinkedIn](https://www.linkedin.com/in/nishant-kumar7/)
