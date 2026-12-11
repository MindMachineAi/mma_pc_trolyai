"use strict";

const q = new URLSearchParams(location.search);
document.getElementById("detail").textContent = `${q.get("url") || ""}\n${q.get("err") || ""}`.trim();
document.getElementById("retry").addEventListener("click", () => window.pca.openDashboard());
document.getElementById("setup").addEventListener("click", () => window.pca.openSetup());
