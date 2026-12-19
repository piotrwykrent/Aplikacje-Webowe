import { useState } from "react";
import Przycisk from "./Przycisk";

function NowyLicznik() {
  const [licznik, setLicznik] = useState(0);

  function dodaj() {
    setLicznik(licznik + 1);
  }

  return (
    <div>
      <div>{licznik}</div>
      <Przycisk dodaj={dodaj} />
    </div>
  );
}

export default NowyLicznik;
