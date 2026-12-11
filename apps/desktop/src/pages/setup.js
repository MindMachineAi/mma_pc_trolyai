"use strict";

const input = document.getElementById("url");
const err = document.getElementById("err");
input.value = new URLSearchParams(location.search).get("current") || "";
input.focus();

document.getElementById("f").addEventListener("submit", async (e) => {
  e.preventDefault();
  err.textContent = "";
  const res = await window.pca.saveServerUrl(input.value);
  if (!res.ok) err.textContent = res.error;
});
