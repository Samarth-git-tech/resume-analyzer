from typing import List

def generate_suggestions(missing_skills: List[str], missing_sections: List[str]) -> List[str]:
    """
    Template-based actionable suggestions.
    Always includes clear guidance reminding candidates to only list skills they genuinely possess.
    """
    suggestions = []

    if missing_skills:
        skill_sample = ", ".join(missing_skills[:6])
        if len(missing_skills) > 6:
            skill_sample += f", and {len(missing_skills) - 6} more"
        suggestions.append(
            f"Target Role Coverage: To improve alignment with this role, consider highlighting experience with: {skill_sample}. (Note: Only add skills and experience you genuinely have)."
        )

    for item in missing_sections:
        if "Contact" in item:
            suggestions.append("Add clear contact information (email address and phone number) so recruiters can reach you.")
        elif "Summary" in item:
            suggestions.append("Add a brief Professional Summary or Objective highlighting your key strengths and career trajectory.")
        elif "Skills" in item:
            suggestions.append("Organize your proficiencies into a dedicated Skills section to optimize readability and automated parsing.")
        elif "Education" in item:
            suggestions.append("Include an Education section indicating your degree, institution, and relevant coursework or certifications.")
        elif "Experience" in item:
            suggestions.append("Feature an Experience or Projects section describing real-world accomplishments with measurable outcomes.")
        elif "link" in item.lower():
            suggestions.append("Include a link to your GitHub profile, LinkedIn account, or portfolio website to showcase verified work.")

    if not suggestions:
        suggestions.append("Excellent resume structure! Your profile covers all recommended sections and meets all target requirements.")

    return suggestions

