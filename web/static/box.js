// The question travels after the #, which browsers never send to a server.
document.getElementById("f").onsubmit = (event) => {
  event.preventDefault();
  const q = document.getElementById("q").value.trim();
  if (q) open(`${document.documentElement.lang === "ar" ? "/ar" : "/"}#ask=${encodeURIComponent(q)}`, "_blank", "noopener");
};
