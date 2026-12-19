import { useState } from "react";

function Logowanie() {
  const [nazwa, setNazwa] = useState("");
  const [haslo, setHaslo] = useState("");
  const [powtorzHaslo, setPowtorzHaslo] = useState("");

  const puste = nazwa === "" || haslo === "" || powtorzHaslo === "";

  function zaloguj() {
    if (haslo !== powtorzHaslo) {
      alert("Hasła nie są zgodne");
    } else {
      alert("Zalogowano poprawnie");
    }
  }

  return (
    <div>
      <div>
        Nazwa użytkownika:{" "}
        <input
          type="text"
          value={nazwa}
          onChange={(e) => setNazwa(e.target.value)}
        />
      </div>
      <div>
        Hasło:{" "}
        <input
          type="text"
          value={haslo}
          onChange={(e) => setHaslo(e.target.value)}
        />
      </div>
      <div>
        Powtórz Hasło:{" "}
        <input
          type="text"
          value={powtorzHaslo}
          onChange={(e) => setPowtorzHaslo(e.target.value)}
        />
      </div>
      <button disabled={puste} onClick={zaloguj}>
        Logowanie
      </button>
    </div>
  );
}

export default Logowanie;
