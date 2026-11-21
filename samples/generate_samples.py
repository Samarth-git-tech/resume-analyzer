import os
import json
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib import colors
import docx

SAMPLES_DIR = os.path.dirname(os.path.abspath(__file__))

def create_resume_01_pdf():
    """Sarah Chen - Frontend Engineer (Single-Column PDF)"""
    filepath = os.path.join(SAMPLES_DIR, "resume_01_frontend.pdf")
    c = canvas.Canvas(filepath, pagesize=letter)
    c.setFont("Helvetica-Bold", 18)
    c.drawString(50, 750, "Sarah Chen")
    c.setFont("Helvetica", 10)
    c.drawString(50, 735, "Email: sarah.chen@example.com | Phone: (555) 010-0101 | Portfolio: https://github.com/sarahchen")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 710, "Summary")
    c.setFont("Helvetica", 10)
    c.drawString(50, 695, "Passionate Frontend Developer with 4+ years of experience building modern web apps.")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 670, "Skills")
    c.setFont("Helvetica", 10)
    c.drawString(50, 655, "React, TypeScript, JavaScript, HTML5, CSS3, Tailwind CSS, Jest, WebSockets, Redux")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 630, "Experience")
    c.setFont("Helvetica-Bold", 10)
    c.drawString(50, 615, "Lead Frontend Engineer - NovaTech Labs (2022 - Present)")
    c.setFont("Helvetica", 10)
    c.drawString(50, 600, "Architected high-throughput React dashboard with TypeScript and Tailwind CSS.")
    c.drawString(50, 585, "Implemented automated testing with Jest and Cypress, reducing regression bugs by 40%.")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 560, "Education")
    c.setFont("Helvetica", 10)
    c.drawString(50, 545, "B.S. in Computer Science - Pacific State University (2018 - 2022)")

    c.showPage()
    c.save()

def create_resume_02_twocolumn_pdf():
    """Marcus Vance - Senior Backend Engineer (Two-Column Layout PDF)"""
    filepath = os.path.join(SAMPLES_DIR, "resume_02_backend_twocolumn.pdf")
    c = canvas.Canvas(filepath, pagesize=letter)

    # Header spanning across top
    c.setFont("Helvetica-Bold", 20)
    c.drawString(50, 750, "Marcus Vance")
    c.setFont("Helvetica", 10)
    c.drawString(50, 735, "marcus.vance@example.com | 555-010-0202 | https://linkedin.com/in/marcusvance")

    # Dividing line
    c.setStrokeColor(colors.lightgrey)
    c.line(260, 710, 260, 100)

    # LEFT COLUMN (x: 50 to 240)
    # Left Column: Skills & Education
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 700, "Technical Skills")
    c.setFont("Helvetica", 9)
    c.drawString(50, 680, "Java, Spring Boot, Spring")
    c.drawString(50, 665, "PostgreSQL, MySQL, Redis")
    c.drawString(50, 650, "Docker, Kubernetes, AWS")
    c.drawString(50, 635, "Kafka, gRPC, REST API")
    c.drawString(50, 620, "CI/CD, Git, Linux")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 580, "Education")
    c.setFont("Helvetica", 9)
    c.drawString(50, 560, "M.S. Software Engineering")
    c.drawString(50, 545, "Metro Tech University (2020)")
    c.drawString(50, 530, "B.S. Computer Science (2018)")

    # RIGHT COLUMN (x: 280 to 550)
    # Right Column: Summary & Experience
    c.setFont("Helvetica-Bold", 12)
    c.drawString(280, 700, "Professional Summary")
    c.setFont("Helvetica", 9)
    c.drawString(280, 680, "Distributed systems architect with 7+ years of experience in high-scale Java.")
    c.drawString(280, 665, "Specialized in microservices, low-latency APIs, and cloud infrastructure.")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(280, 635, "Work Experience")
    c.setFont("Helvetica-Bold", 9)
    c.drawString(280, 615, "Principal Engineer - CloudScale Corp (2021 - Present)")
    c.setFont("Helvetica", 9)
    c.drawString(280, 600, "Led Java microservices modernization using Spring Boot and Kafka.")
    c.drawString(280, 585, "Scaled PostgreSQL database clusters and Redis caches to 50k QPS.")
    c.drawString(280, 570, "Managed Kubernetes deployments on AWS with automated CI/CD pipelines.")

    c.setFont("Helvetica-Bold", 9)
    c.drawString(280, 540, "Senior Backend Developer - DataFlow Systems (2018 - 2021)")
    c.setFont("Helvetica", 9)
    c.drawString(280, 525, "Designed high-performance gRPC microservices and Docker containers.")

    c.showPage()
    c.save()

def create_resume_03_docx():
    """Elena Rostova - Full Stack Engineer (DOCX)"""
    filepath = os.path.join(SAMPLES_DIR, "resume_03_fullstack.docx")
    doc = docx.Document()
    doc.add_heading("Elena Rostova", level=0)
    doc.add_paragraph("Email: elena.rostova@example.com | Phone: 555-010-0303 | GitHub: https://github.com/erostova")

    doc.add_heading("Summary", level=1)
    doc.add_paragraph("Full Stack Software Engineer proficient in TypeScript, Node.js, C#, and modern web frameworks.")

    doc.add_heading("Skills", level=1)
    doc.add_paragraph("C#, .NET Core, ASP.NET, Node.js, Express, TypeScript, React, PostgreSQL, MongoDB, Docker, Git")

    doc.add_heading("Experience", level=1)
    p = doc.add_paragraph()
    p.add_run("Full Stack Developer - Enterprise Solutions Ltd (2021 - Present)\n").bold = True
    p.add_run("Developed enterprise web applications with ASP.NET Core backend and React frontend. Integrated MongoDB and PostgreSQL databases.")

    doc.add_heading("Education", level=1)
    doc.add_paragraph("B.Eng. in Software Engineering - Northern Institute of Technology (2017 - 2021)")

    doc.save(filepath)

def create_resume_04_docx():
    """Alex Kim - Data Scientist & ML Engineer (DOCX)"""
    filepath = os.path.join(SAMPLES_DIR, "resume_04_data_ml.docx")
    doc = docx.Document()
    doc.add_heading("Alex Kim", level=0)
    doc.add_paragraph("Email: alex.kim@example.com | Phone: 555-010-0404 | LinkedIn: https://linkedin.com/in/alexkim-ml")

    doc.add_heading("Summary", level=1)
    doc.add_paragraph("Data Scientist specializing in Machine Learning, Deep Learning, and predictive modeling with Python.")

    doc.add_heading("Skills", level=1)
    doc.add_paragraph("Python, Machine Learning, Deep Learning, PyTorch, TensorFlow, Scikit-Learn, Pandas, NumPy, SQL, NLP")

    doc.add_heading("Experience", level=1)
    p = doc.add_paragraph()
    p.add_run("Machine Learning Engineer - DeepInsights AI (2022 - Present)\n").bold = True
    p.add_run("Built natural language processing pipelines using PyTorch and Transformers. Deployed predictive models using Python, Pandas, and Scikit-Learn.")

    doc.add_heading("Education", level=1)
    doc.add_paragraph("M.S. in Data Science - University of California (2020 - 2022)")

    doc.save(filepath)

def create_resume_05_txt():
    """Priya Sharma - DevOps & Cloud Engineer (TXT)"""
    filepath = os.path.join(SAMPLES_DIR, "resume_05_devops.txt")
    content = """Priya Sharma
Email: priya.sharma@example.com | Phone: 555-010-0505
LinkedIn: https://linkedin.com/in/priyasharma-devops

Summary
Senior DevOps Engineer with extensive experience in cloud architecture, CI/CD automation, and container orchestration.

Skills
Docker, Kubernetes, AWS, Terraform, Ansible, Linux, Bash, CI/CD, Helm, Prometheus, Grafana

Experience
Lead Cloud Engineer - NextGen Cloud Partners (2020 - Present)
- Automated AWS multi-region infrastructure using Terraform and Ansible.
- Managed Kubernetes clusters, Helm charts, and Prometheus monitoring.
- Built zero-downtime CI/CD deployment pipelines for containerized microservices.

Education
B.S. in Information Technology - Texas State University (2016 - 2020)
"""
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(content.strip())

def create_resume_06_pdf():
    """David Miller - QA Automation Engineer (PDF)"""
    filepath = os.path.join(SAMPLES_DIR, "resume_06_qa_engineer.pdf")
    c = canvas.Canvas(filepath, pagesize=letter)
    c.setFont("Helvetica-Bold", 18)
    c.drawString(50, 750, "David Miller")
    c.setFont("Helvetica", 10)
    c.drawString(50, 735, "david.miller@example.com | 555-010-0606 | https://github.com/davidmiller-qa")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 710, "Summary")
    c.setFont("Helvetica", 10)
    c.drawString(50, 695, "QA Automation Engineer with deep expertise in testing frameworks and automated test suites.")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 670, "Skills")
    c.setFont("Helvetica", 10)
    c.drawString(50, 655, "Selenium, Cypress, Pytest, Postman, Python, Test Automation, Quality Assurance, TDD")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 630, "Experience")
    c.setFont("Helvetica-Bold", 10)
    c.drawString(50, 615, "Senior QA Automation Specialist - QualityFirst Systems (2021 - Present)")
    c.setFont("Helvetica", 10)
    c.drawString(50, 600, "Developed end-to-end testing suites with Cypress, Pytest, and Selenium.")
    c.drawString(50, 585, "Configured automated Postman API test collections in continuous delivery pipelines.")

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, 560, "Education")
    c.setFont("Helvetica", 10)
    c.drawString(50, 545, "B.S. in Computer Information Systems - Ohio Valley College (2017 - 2021)")

    c.showPage()
    c.save()

def create_resume_07_docx():
    """Chloe Dubois - Mobile Developer (DOCX)"""
    filepath = os.path.join(SAMPLES_DIR, "resume_07_mobile_dev.docx")
    doc = docx.Document()
    doc.add_heading("Chloe Dubois", level=0)
    doc.add_paragraph("Email: chloe.dubois@example.com | Phone: 555-010-0707 | Portfolio: https://github.com/chloedubois")

    doc.add_heading("Summary", level=1)
    doc.add_paragraph("Mobile Application Engineer experienced in native iOS, Android, and cross-platform mobile frameworks.")

    doc.add_heading("Skills", level=1)
    doc.add_paragraph("Swift, Kotlin, Flutter, React Native, REST API, Git, Mobile, UI/UX")

    doc.add_heading("Experience", level=1)
    p = doc.add_paragraph()
    p.add_run("Lead Mobile Developer - AppSphere Studio (2021 - Present)\n").bold = True
    p.add_run("Engineered cross-platform mobile apps with Flutter and React Native. Published Swift and Kotlin apps to App Store and Google Play.")

    doc.add_heading("Education", level=1)
    doc.add_paragraph("B.S. in Computer Science - University of Montreal (2017 - 2021)")

    doc.save(filepath)

def create_resume_08_txt():
    """Tariq Al-Mansoor - Cybersecurity Analyst (TXT)"""
    filepath = os.path.join(SAMPLES_DIR, "resume_08_cybersecurity.txt")
    content = """Tariq Al-Mansoor
Email: tariq.almansoor@example.com | Phone: 555-010-0808
LinkedIn: https://linkedin.com/in/tariqalmansoor-sec

Summary
Cybersecurity Specialist focused on threat detection, vulnerability assessment, and security automation.

Skills
Linux, Python, Bash, SIEM, Splunk, Wireshark, Penetration Testing, Docker, Git

Experience
Information Security Analyst - CyberGuard Solutions (2021 - Present)
- Monitored security telemetry using Splunk SIEM and Wireshark traffic analysis.
- Automated incident response playbooks with Python and Bash scripts on Linux environments.

Education
B.S. in Cybersecurity - National Cyber Institute (2017 - 2021)
"""
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(content.strip())

def create_resume_09_txt():
    """Jordan Blake - Edge Cases & Trap Test Resume (TXT)"""
    filepath = os.path.join(SAMPLES_DIR, "resume_09_ambiguous_and_edge.txt")
    content = """Jordan Blake
Email: jordan.blake@example.com | Phone: 555-010-0909
GitHub: https://github.com/jordanblake

Summary
Software developer with multifaceted technical skills.
I know Python. I also build web applications with Python/Django.
Proficient in (Java) programming and object-oriented architecture.
Experienced with C++, C# and modern node.js microservices.
Used Excel and SQL for reporting and business intelligence metrics.

Skills
Go, R, C, TypeScript, PostgreSQL

Experience
Software Engineer - Polyglot Systems (2022 - Present)
- Developed backend microservices using Node.js, C#, and Go.
- Maintained data analytics pipelines with R and PostgreSQL.
- Note: excel in teamwork and dedication (this phrase should NOT trigger Excel).
- Mentioned Javascript frontend integration without using Java standalone here.

Education
B.S. in Computer Science - City University (2018 - 2022)
"""
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(content.strip())

def create_resume_10_corrupt():
    """Corrupt file for robust error handling tests"""
    filepath = os.path.join(SAMPLES_DIR, "resume_10_corrupt_file.pdf")
    # Starts with %PDF but corrupted content
    with open(filepath, "wb") as f:
        f.write(b"%PDF-1.4\n%Corrupted bytes: \x00\xFF\xFE\x01\x02this is not a valid pdf trailer")

def generate_expected_json():
    """Generates ground-truth skills dictionary for testing >= 90% recall."""
    expected = {
        "resume_01_frontend.pdf": [
            "react", "typescript", "javascript", "html5", "css3", "tailwind css", "jest", "websockets", "cypress"
        ],
        "resume_02_backend_twocolumn.pdf": [
            "java", "spring boot", "spring", "postgresql", "mysql", "redis", "docker", "kubernetes", "aws", "kafka", "grpc", "ci/cd", "git", "linux"
        ],
        "resume_03_fullstack.docx": [
            "c#", ".net core", "asp.net", "node.js", "express", "typescript", "react", "postgresql", "mongodb", "docker", "git"
        ],
        "resume_04_data_ml.docx": [
            "python", "machine learning", "deep learning", "pytorch", "tensorflow", "scikit-learn", "pandas", "numpy", "sql", "nlp", "transformers"
        ],
        "resume_05_devops.txt": [
            "docker", "kubernetes", "aws", "terraform", "ansible", "linux", "bash", "ci/cd", "helm", "prometheus", "grafana"
        ],
        "resume_06_qa_engineer.pdf": [
            "selenium", "cypress", "pytest", "postman", "python", "test automation", "quality assurance", "tdd"
        ],
        "resume_07_mobile_dev.docx": [
            "swift", "kotlin", "flutter", "react native", "rest api", "git", "ui/ux"
        ],
        "resume_08_cybersecurity.txt": [
            "linux", "python", "bash", "splunk", "docker", "git"
        ],
        "resume_09_ambiguous_and_edge.txt": [
            "python", "django", "java", "c++", "c#", "node.js", "excel", "sql", "go", "r", "c", "typescript", "postgresql", "javascript"
        ]
    }

    filepath = os.path.join(SAMPLES_DIR, "expected.json")
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(expected, f, indent=2)

def main():
    print("Generating synthetic resume samples...")
    create_resume_01_pdf()
    create_resume_02_twocolumn_pdf()
    create_resume_03_docx()
    create_resume_04_docx()
    create_resume_05_txt()
    create_resume_06_pdf()
    create_resume_07_docx()
    create_resume_08_txt()
    create_resume_09_txt()
    create_resume_10_corrupt()
    generate_expected_json()
    print("Successfully created 10 synthetic resumes and samples/expected.json!")

if __name__ == "__main__":
    main()

