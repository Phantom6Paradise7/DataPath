"""Salary prediction: ridge regression on one-hot role, seniority and region plus
skill flags, fitted on log salary so effects are multiplicative (a skill adds a
percentage, not a fixed amount). Solved exactly with the normal equations.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field


def _solve(a: list[list[float]], b: list[float]) -> list[float]:
    """Gaussian elimination with partial pivoting."""
    n = len(b)
    m = [row[:] + [b[i]] for i, row in enumerate(a)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(m[r][c]))
        m[c], m[p] = m[p], m[c]
        for r in range(c + 1, n):
            f = m[r][c] / m[c][c]
            for k in range(c, n + 1):
                m[r][k] -= f * m[c][k]
    x = [0.0] * n
    for r in range(n - 1, -1, -1):
        x[r] = (m[r][n] - sum(m[r][k] * x[k] for k in range(r + 1, n))) / m[r][r]
    return x


@dataclass
class SalaryModel:
    alpha: float = 1.0
    features: list[str] = field(default_factory=list)
    weights: list[float] = field(default_factory=list)
    rmse_log: float = 0.0

    def _x(self, r: dict) -> list[float]:
        on = {f"role={r['role']}", f"seniority={r['seniority']}", f"region={r['region']}", *(f"skill={s}" for s in r["skills"])}
        return [1.0] + [1.0 if f in on else 0.0 for f in self.features]

    def fit(self, rows: list[dict]) -> "SalaryModel":
        feats = set()
        for r in rows:
            feats |= {f"role={r['role']}", f"seniority={r['seniority']}", f"region={r['region']}", *(f"skill={s}" for s in r["skills"])}
        self.features = sorted(feats)
        X = [self._x(r) for r in rows]
        y = [math.log(r["salary"]) for r in rows]
        d = len(X[0])
        xtx = [[sum(row[i] * row[j] for row in X) + (self.alpha if i == j and i > 0 else 0.0) for j in range(d)] for i in range(d)]
        xty = [sum(row[i] * yi for row, yi in zip(X, y)) for i in range(d)]
        self.weights = _solve(xtx, xty)
        res = [yi - sum(w * v for w, v in zip(self.weights, row)) for row, yi in zip(X, y)]
        self.rmse_log = math.sqrt(sum(e * e for e in res) / len(res))
        return self

    def predict(self, role: str, seniority: str, region: str, skills: list[str]) -> dict:
        x = self._x({"role": role, "seniority": seniority, "region": region, "skills": skills})
        mu = sum(w * v for w, v in zip(self.weights, x))
        # ~80% interval from the residual spread on the log scale.
        return {"salary": math.exp(mu), "low": math.exp(mu - 1.2816 * self.rmse_log), "high": math.exp(mu + 1.2816 * self.rmse_log)}

    def skill_effects(self) -> dict[str, float]:
        """Percentage effect of each skill holding everything else equal."""
        return {f[6:]: math.exp(w) - 1 for f, w in zip(self.features, self.weights[1:]) if f.startswith("skill=")}


def r2(model: SalaryModel, rows: list[dict]) -> float:
    y = [math.log(r["salary"]) for r in rows]
    p = [math.log(model.predict(r["role"], r["seniority"], r["region"], r["skills"])["salary"]) for r in rows]
    my = sum(y) / len(y)
    return 1 - sum((a - b) ** 2 for a, b in zip(y, p)) / sum((a - my) ** 2 for a in y)
