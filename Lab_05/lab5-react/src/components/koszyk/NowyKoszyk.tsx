import Produkt from "./Produkt";

function NowyKoszyk() {
  const Produkty = ["Jabłko", "Gruszka", "Banan", "Śliwka", "Wiśnia"];

  return (
    <div>
      {Produkty.map((nazwa, index) => (
        <Produkt key={index} nazwa={nazwa} />
      ))}
    </div>
  );
}

export default NowyKoszyk;
