"""DataPath: open data tooling for the job market (fictional sample data)."""
from .analysis import load_postings, recommend, role_profiles, salary_summary, skill_trends
from .model import SalaryModel, r2

__all__ = ["load_postings", "recommend", "role_profiles", "salary_summary", "skill_trends", "SalaryModel", "r2"]
__version__ = "0.1.0"
