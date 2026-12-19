import { useState } from "react";

function Licznik() {
  const [licznik, setLicznik] = useState(0);

  return (
    <div>
      <div>{licznik}</div>
      <button onClick={() => setLicznik(licznik + 1)}>Dodaj</button>
    </div>
  );
}

export default Licznik;
