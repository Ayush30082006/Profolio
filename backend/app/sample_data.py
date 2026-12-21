"""Sample student profile and job description used for the demo account and tests."""

SAMPLE_RESUME = {
    "personal": {
        "name": "riya sharma",
        "email": "riya.sharma@example.com",
        "phone": "+91 98765 43210",
        "location": "Bengaluru, India",
        "linkedin": "https://www.linkedin.com/in/riya-sharma-demo",
        "github": "github.com/riya-demo",
        "website": "",
    },
    "target_role": "Software Developer Intern",
    "career_interests": "full-stack web development and applied machine learning",
    "summary": "",
    "education": [
        {"institution": "Dr. Ambedkar Institute of Technology", "degree": "B.E.", "field": "Information Science and Engineering",
         "start": "2024", "end": "2028", "score": "CGPA 8.7"},
        {"institution": "Delhi Public School", "degree": "Class XII (CBSE)", "field": "PCM", "start": "", "end": "2024", "score": "92%"},
    ],
    "skills": [
        {"category": "Languages", "items": ["python", "java", "javascript, sql"]},
        {"category": "Frameworks & Tools", "items": ["reactjs", "flask", "git", "html", "css"]},
        {"category": "Soft Skills", "items": ["teamwork", "communication"]},
    ],
    "projects": [
        {"title": "Campus event management portal", "tech": "React, Flask, MySQL", "link": "github.com/riya-demo/events",
         "bullets": ["i worked on a web app where students can register for college events",
                     "made login system and admin dashboard used by 300+ students",
                     "used REST api between react frontend and flask backend"]},
        {"title": "Movie recommendation system", "tech": "Python, Pandas, scikit-learn",
         "bullets": ["was responsible for building a content based recommender using cosine similarity",
                     "cleaned and analysed a dataset of 5000 movies with pandas", "deployed it with docker"]},
    ],
    "experience": [
        {"role": "Web Development Intern", "organization": "TechNova Solutions", "start": "Jun 2025", "end": "Jul 2025",
         "bullets": ["helped the team fix bugs in the company website", "created reusable react components for the dashboard"]},
    ],
    "certifications": [
        {"name": "Python for Data Science", "issuer": "NPTEL", "year": "2025"},
    ],
    "achievements": ["Finalist, college hackathon 2025 (top 10 of 120 teams)", "solved 250+ problems on LeetCode"],
    "extracurricular": ["Member, Coding Club of Dr. AIT", "Volunteer, NSS"],
}

SAMPLE_JD = """Software Developer Intern - Web Platform

We are looking for a motivated final-year or pre-final-year B.E./B.Tech student to join our web platform team.

Responsibilities:
- Build responsive user interfaces with React and JavaScript
- Develop REST APIs using Python (Flask or FastAPI)
- Work with SQL databases such as PostgreSQL or MySQL
- Write unit tests and participate in code reviews using Git and GitHub
- Containerise services with Docker and deploy to AWS

Requirements:
- Pursuing B.E./B.Tech in Computer Science, Information Science or related field with CGPA 7.5+
- Strong understanding of data structures, algorithms and OOP
- Good communication and teamwork skills
- Familiarity with TypeScript is a plus
"""
