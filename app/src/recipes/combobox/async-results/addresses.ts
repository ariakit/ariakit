import { matchSorter } from "match-sorter";

export interface Address {
  id: string;
  street: string;
  city: string;
  postcode: string;
}

const addresses: Address[] = [
  { id: "1", street: "12 Harbor Street", city: "Alder Bay", postcode: "40213" },
  { id: "2", street: "18 Harbor Street", city: "Alder Bay", postcode: "40213" },
  { id: "3", street: "4 Harbor Lane", city: "Fernhill", postcode: "51870" },
  { id: "4", street: "210 Hill Road", city: "Fernhill", postcode: "51872" },
  { id: "5", street: "7 Mill Lane", city: "Cedar Falls", postcode: "33016" },
  { id: "6", street: "31 Mill Lane", city: "Cedar Falls", postcode: "33016" },
  { id: "7", street: "5 Orchard Way", city: "Alder Bay", postcode: "40218" },
  { id: "8", street: "88 Station Road", city: "West Ridge", postcode: "27441" },
  { id: "9", street: "2 Station Square", city: "Fernhill", postcode: "51870" },
];

/**
 * Finds addresses that match a text. It stands in for a request to an address
 * service, so it takes a moment, and an abort signal cancels it.
 */
export function searchAddresses(text: string, signal: AbortSignal) {
  return new Promise<Address[]>((resolve, reject) => {
    const timer = setTimeout(() => {
      const keys = [
        (address: Address) => `${address.street} ${address.city}`,
        "postcode",
      ];
      resolve(matchSorter(addresses, text, { keys }).slice(0, 5));
    }, 600);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}
