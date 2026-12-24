"""Fill the database with a made-up recruitment season, for local development.

    python manage.py seed           # refuses if there is data already
    python manage.py seed --reset   # deletes everything in Inbound first

Every name, enrolment number, phone number and email here is invented.
Never add real candidates' data to this file or to the repo.
"""

import datetime
import random

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from mainapp.marks import recalculate
from mainapp.models import (
    Candidate,
    Chats,
    InfoToConvey,
    Interview_Panel,
    Question,
    Question_Status,
    Round,
    Round_Info,
    RubricLine,
    Season,
    Section,
    Sectional_Marks,
    User,
    Waitlist,
)

FIRST_NAMES = [
    "Aditi",
    "Arjun",
    "Diya",
    "Farhan",
    "Gauri",
    "Harsh",
    "Ira",
    "Jatin",
    "Kavya",
    "Lakshay",
    "Mahi",
    "Nikhil",
    "Ojas",
    "Pari",
    "Rehan",
    "Sana",
    "Tanmay",
    "Uma",
    "Vihaan",
    "Yash",
    "Zoya",
    "Aryan",
    "Bhavna",
    "Chirag",
    "Devika",
    "Eshan",
    "Falguni",
    "Gaurav",
    "Hina",
    "Ishaan",
    "Jiya",
    "Kunal",
    "Lavanya",
    "Manav",
    "Naina",
    "Om",
    "Prisha",
    "Ritvik",
    "Siya",
    "Tushar",
]
LAST_NAMES = [
    "Agarwal",
    "Bose",
    "Chauhan",
    "Das",
    "Fernandes",
    "Ghosh",
    "Hegde",
    "Jain",
    "Kulkarni",
    "Lal",
    "Menon",
    "Nair",
    "Pandey",
    "Qureshi",
    "Reddy",
    "Saxena",
    "Thakur",
    "Upadhyay",
    "Varma",
    "Yadav",
]
BRANCHES = [
    ("CSE", "14"),
    ("ECE", "13"),
    ("EE", "15"),
    ("ME", "19"),
    ("CE", "10"),
    ("MT", "21"),
    ("PH", "22"),
    ("CH", "12"),
    ("BT", "11"),
    ("ECO", "16"),
]

# (name, year, enrolment number). As on Channel i, the username is the enrolment number.
# The 4th years are also Django admins.
MEMBERS = [
    ("Aarav Sharma", 4, "23114001"),
    ("Meera Iyer", 4, "23115002"),
    ("Kabir Singh", 3, "24113003"),
    ("Ananya Rao", 3, "24114004"),
    ("Rohan Verma", 2, "25119005"),
    ("Isha Gupta", 2, "25114006"),
]

# Each round: (name, type, [(section name, weightage, [(question name, text, max marks)])]).
DEVELOPER_ROUNDS = [
    (
        "Written test",
        "T",
        [
            (
                "Programming",
                2,
                [
                    (
                        "Q1 Reverse words",
                        "Reverse the order of words in a sentence without using split().",
                        10,
                    ),
                    (
                        "Q2 Mess queue",
                        "Simulate the dinner queue at a bhawan mess with a circular buffer.",
                        10,
                    ),
                    ("Q3 Bus timings", "Given campus bus timings, find the next bus from any stop.", 10),
                ],
            ),
            (
                "Aptitude",
                1,
                [
                    ("Q4 Puzzles", "Five short logic puzzles.", 10),
                    (
                        "Q5 Estimation",
                        "How many cups of chai are sold on campus in a day? Show your reasoning.",
                        10,
                    ),
                ],
            ),
            (
                "Web basics",
                1,
                [
                    ("Q6 HTTP", "What happens between typing channeli.in and seeing the page?", 10),
                ],
            ),
        ],
    ),
    (
        "Tech interview",
        "IT",
        [
            (
                "Data structures",
                2,
                [
                    ("Hash maps", "Explain how a hash map handles collisions.", 10),
                    ("Trees", "Find the lowest common ancestor of two nodes.", 10),
                ],
            ),
            (
                "Projects",
                1,
                [
                    ("Walkthrough", "Walk us through a project you built and one bug you fixed in it.", 10),
                ],
            ),
        ],
    ),
    (
        "Project",
        "P",
        [
            ("Code quality", 1, []),
            ("Features", 1, []),
            ("Presentation", 1, []),
        ],
    ),
]

# Question name: its rubric, as (line, max marks).
RUBRICS = {
    "Q3 Bus timings": [
        ("Correct when buses are sorted", 4),
        ("Handles a faster later bus", 3),
        ("Explains complexity", 3),
    ],
}

DESIGNER_ROUNDS = [
    (
        "Design task",
        "P",
        [
            ("Visual design", 1, []),
            ("Research", 1, []),
        ],
    ),
    (
        "Design interview",
        "IT",
        [
            (
                "Portfolio",
                1,
                [
                    ("Portfolio review", "Pick two pieces from your portfolio and explain the choices.", 10),
                ],
            ),
            (
                "Critique",
                1,
                [
                    ("App critique", "Critique the Channel i app's home screen.", 10),
                ],
            ),
        ],
    ),
]


class Command(BaseCommand):
    help = "Fill the database with a made-up recruitment season for local development."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete all Inbound data first.")
        parser.add_argument("--random-seed", type=int, default=2026, help="Same seed, same data.")

    def handle(self, *args, reset=False, random_seed=2026, **options):
        if getattr(settings, "PRODUCTION", False):
            raise CommandError("seed only runs on a development database.")
        if Season.objects.exists() or User.objects.exists():
            if not reset:
                raise CommandError(
                    "The database already has data. Run `python manage.py seed --reset` to replace it."
                )
            self.reset()

        self.rng = random.Random(random_seed)
        self.used_names = set()
        self.enrolment_counter = 100
        with transaction.atomic():
            users = self.make_users()
            year = timezone.now().year
            self.make_developer_season(
                f"Developer recruitment {year}", year, users, ongoing=True, candidates=30
            )
            self.make_designer_season(f"Designer recruitment {year}", year, users)
            self.make_developer_season(
                f"Developer recruitment {year - 2}", year - 2, users, ongoing=False, candidates=10
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {Season.objects.count()} seasons, {Candidate.objects.count()} candidates "
                f"and {User.objects.count()} IMG members."
            )
        )
        self.stdout.write(f"Log in at {settings.BACKEND_HOST}dev_login/")

    def reset(self):
        for model in (
            Chats,
            InfoToConvey,
            Waitlist,
            Question_Status,
            Sectional_Marks,
            Round_Info,
            Interview_Panel,
            Question,
            Section,
            Round,
            Candidate,
            Season,
            User,
        ):
            model.objects.all().delete()

    # Users and candidates

    def make_users(self):
        users = []
        for name, year, enrolment in MEMBERS:
            user = User.objects.create(
                username=enrolment,
                name=name,
                year=year,
                enrolment_number=enrolment,
                email=f"{name.split()[0].lower()}@example.com",
                first_name=name.split()[0],
                last_name=name.split()[1],
                is_staff=year == 4,
                is_superuser=year == 4,
            )
            user.set_unusable_password()
            user.save()
            users.append(user)
        return users

    def fake_name(self):
        while True:
            name = f"{self.rng.choice(FIRST_NAMES)} {self.rng.choice(LAST_NAMES)}"
            if name not in self.used_names:
                self.used_names.add(name)
                return name

    def make_candidates(self, season, count, session):
        candidates = []
        for _ in range(count):
            name = self.fake_name()
            year = self.rng.choice([1, 1, 1, 2])
            branch, code = self.rng.choice(BRANCHES)
            self.enrolment_counter += 1
            joined = (session - year + 1) % 100
            candidates.append(
                Candidate(
                    season=season,
                    name=name,
                    email=f"{name.lower().replace(' ', '.')}@example.com",
                    branch=branch,
                    year=year,
                    CG=round(self.rng.uniform(6.2, 9.9), 2) if year == 2 else None,
                    mobile_no=f"00000{self.enrolment_counter:05d}",
                    enrollment_number=f"{joined:02d}1{code}{self.enrolment_counter:03d}"[:8],
                    candidate_from=self.rng.choice(["T", "T", "T", "P", "O"]),
                )
            )
        return Candidate.objects.bulk_create(candidates)

    # Rounds, sections and questions

    def make_rounds(self, season, spec, users):
        rounds = []
        for round_name, round_type, sections in spec:
            rnd = Round.objects.create(season=season, name=round_name, type=round_type)
            for section_name, weightage, questions in sections:
                section = Section.objects.create(
                    round=rnd,
                    name=section_name,
                    weightage=weightage,
                    max_marks=sum(q[2] for q in questions) or 10,
                )
                for question_name, text, max_marks in questions:
                    question = Question.objects.create(
                        section=section,
                        question_name=question_name,
                        question_text=text,
                        max_marks=max_marks,
                    )
                    question.asignee.set(self.rng.sample(users[:4], 2))
                    RubricLine.objects.bulk_create(
                        RubricLine(question=question, text=line, max_marks=marks, order=order)
                        for order, (line, marks) in enumerate(RUBRICS.get(question_name, []))
                    )
            rounds.append(rnd)
        return rounds

    def add_to_round(self, rnd, candidates, unchecked_share=0.0, panel=None):
        """Put candidates in a round with marks, the way the app does: one row per section and question."""
        for candidate in candidates:
            unchecked = self.rng.random() < unchecked_share
            info = Round_Info.objects.create(
                student=candidate,
                round=rnd,
                panel=panel,
                time_start=timezone.now() - datetime.timedelta(days=self.rng.randint(1, 20)),
                duration=datetime.timedelta(minutes=self.rng.choice([20, 30, 45])),
                remarks=None
                if unchecked
                else self.rng.choice(
                    ["Strong basics.", "Needs to explain more.", "Good attitude.", "Quick learner.", ""]
                ),
            )
            total = 0
            for section in rnd.section_round.order_by("pk"):
                questions = list(section.question_section.order_by("pk"))
                section_total = None
                if questions:
                    for question in questions:
                        marks = None if unchecked else self.rng.randint(0, question.max_marks)
                        Question_Status.objects.create(question=question, student=candidate, marks=marks)
                        if marks is not None:
                            section_total = (section_total or 0) + marks
                elif not unchecked:
                    section_total = self.rng.randint(2, section.max_marks)
                Sectional_Marks.objects.create(section=section, student=candidate, marks=section_total)
                total += section_total or 0
            info._marks_obtained = None if unchecked else total
            info.save()
        recalculate(rnd.id)

    def top(self, rnd, count):
        infos = Round_Info.objects.filter(round=rnd, _marks_obtained__isnull=False).order_by(
            "-_marks_obtained", "pk"
        )
        return [info.student for info in infos[:count]]

    # Seasons

    def make_developer_season(self, name, session, users, ongoing, candidates):
        season = Season.objects.create(
            name=name, session=session, season_type="developer", is_ongoing=ongoing
        )
        people = self.make_candidates(season, candidates, session)
        test, interview, project = self.make_rounds(season, DEVELOPER_ROUNDS, users)

        self.add_to_round(test, people)
        shortlisted = self.top(test, len(people) // 2)
        for candidate in people:
            if candidate not in shortlisted and self.rng.random() < 0.3:
                candidate.is_exterminated = True
                candidate.save()

        panels = [
            self.make_panel(season, "LHC 101", "tech", users[0:2] + users[4:5]),
            self.make_panel(season, "IMG lab", "tech", users[2:4] + users[5:6]),
            self.make_panel(season, "Library seminar room", "hr", [users[1], users[3]]),
        ]
        waiting = shortlisted[-3:] if ongoing else []
        interviewed = [c for c in shortlisted if c not in waiting]
        half = len(interviewed) // 2
        self.add_to_round(
            interview, interviewed[:half], unchecked_share=0.2 if ongoing else 0, panel=panels[0]
        )
        self.add_to_round(
            interview, interviewed[half:], unchecked_share=0.2 if ongoing else 0, panel=panels[1]
        )

        finalists = self.top(interview, max(3, len(interviewed) // 2))
        self.add_to_round(project, finalists, unchecked_share=0.3 if ongoing else 0)
        for info in Round_Info.objects.filter(round=project):
            info.submission_link = f"https://github.com/example/inbound-project-{info.student_id}"
            info.save()

        if ongoing:
            for candidate in waiting:
                Waitlist.objects.create(student=candidate, round=interview, season=season)
            panel = panels[0]
            panel.is_active = True
            panel.current_round = interview
            panel.current_student = interviewed[0]
            panel.start_time = timezone.now() - datetime.timedelta(minutes=12)
            panel.save()
            self.make_info(season, test, shortlisted[:6], "selected for the tech interview")
            self.make_chats(users, panels)
        return season

    def make_designer_season(self, name, session, users):
        season = Season.objects.create(name=name, session=session, season_type="designer", is_ongoing=True)
        people = self.make_candidates(season, 12, session)
        task, interview = self.make_rounds(season, DESIGNER_ROUNDS, users)
        self.add_to_round(task, people, unchecked_share=0.1)
        panel = self.make_panel(season, "Design studio", "tech", [users[1], users[3]])
        self.add_to_round(interview, self.top(task, 5), unchecked_share=0.4, panel=panel)
        return season

    def make_panel(self, season, location, panel_type, members):
        panel = Interview_Panel.objects.create(season=season, location=location, type=panel_type)
        panel.members.set(members)
        return panel

    def make_info(self, season, rnd, candidates, information):
        for i, candidate in enumerate(candidates):
            InfoToConvey.objects.create(
                season=season,
                student=candidate,
                information=information,
                round_info=Round_Info.objects.get(round=rnd, student=candidate),
                is_conveyed=i % 2 == 0,
                remarks="Called on phone." if i % 2 == 0 else None,
            )

    def make_chats(self, users, panels):
        messages = [
            (users[0], None, "Tech interviews start at 6 pm. Panels, please be in your rooms by 5:50."),
            (users[2], None, "IMG lab projector isn't working, we'll use a laptop."),
            (users[4], panels[0], "Next candidate is here."),
            (users[0], panels[0], "Send them in, we're done with the current one in 5 minutes."),
            (users[5], panels[1], "Can someone bring more A4 sheets?"),
        ]
        for sender, panel, message in messages:
            Chats.objects.create(sender=sender, panel=panel, message=message)
