# Inbound

IMG's recruitment manager. A season runs from the written test to the last interview. In Inbound, seniors set up its rounds, mark every candidate question by question, run interview panels from a live waitlist, and decide who goes through.

![Marks for a written test: one column per section and question, one row per candidate](docs/marks.png)

## Where it's going

IMG used Inbound for its 2023 recruitment, then it sat untouched for three years. The goal is to get it ready for IMG's next recruitment season: fix what broke, make marking fast and fair across panels, and make it something a new batch of maintainers can run without the original author. It's also being redesigned one screen at a time: [docs/design](docs/design/README.md) has the target screens, and the screenshots here show where it is today.

Everything here runs on your laptop with made-up data. You don't need Channel i, Postgres or Redis.

## What it does

- **Seasons and rounds.** A season (say, Developer recruitment 2026) has rounds: a written test, interviews and a project. Each round has sections, and sections have questions.
- **Marking.** Every candidate in a round gets a row for each section and question. Marks add up to section and round totals. Each total is also normalised (a z-score), so you can compare candidates across sections that were marked differently.
- **Shortlisting.** Show the top N% by total, by a section or by a question. Then move them to the next round or eliminate them.
- **Interview panels.** Panels have members, a room and a type. A live waitlist shows who's next, and a panel page has a timer and the candidate's details.
- **Information to convey.** A list of who has to be told what ("selected for the tech interview"), and whether someone has called them yet.
- **Chat.** A live chat for everyone, plus one per panel.
- **Years.** 3rd and 4th years run the season. 1st and 2nd years see candidates' contact details so they can call them, but not marks or CGs.

![The panels page: three panels with their members and current candidate, and the waitlist](docs/panels.png)

## What's in here

| Folder | What it is |
| --- | --- |
| [`backend/`](backend) | Django 5.2, Django REST Framework and Channels. The `mainapp` app has the models, the JSON API under `/api/` and the websockets under `/ws/` |
| [`frontend/`](frontend) | React 18 with MUI and Redux Toolkit, built with Vite |
| [`docs/`](docs) | [How Inbound works](docs/how-it-works.md): the data model, how marks flow, and who can do what |

## Run it

You need Python 3.10+ and Node 24. [CONTRIBUTING.md](CONTRIBUTING.md) has the full steps, including Windows.

```sh
# terminal 1
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed
python manage.py runserver

# terminal 2
cd frontend
npm ci
npm run dev
```

Open <http://localhost:3000>, click **Login With Omniport** and pick anyone from the list. The list only appears on your laptop.

![The dev login page lists six made-up IMG members from 2nd to 4th year](docs/dev-login.png)

## Credits

[Samrat Middha](https://github.com/samratmiddha) wrote Inbound in 2022–23 ([backend](https://github.com/samratmiddha/Inbound-backend), [frontend](https://github.com/samratmiddha/Inbound-Frontend), [Docker](https://github.com/samratmiddha/Inbound-Docker), [nginx](https://github.com/samratmiddha/inbound-nginx)). This repo starts from that code with fresh history, for MergeFest 2026 by IMG, IIT Roorkee.
