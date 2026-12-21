// PROTOTYPE — throwaway. Alternatives for the "what's in the app" band and its three cards,
// scoped to #features so the rest of the page keeps the selected palette. `?band=1|2|3`.

export interface Band {
  key: string;
  name: string;
  css: string;
}

const card = (n: number, bg: string, title: string, body: string, dark = false) =>
  `${dark ? ".dark " : ""}#features li:nth-child(${n}){background-color:${bg}}` +
  `${dark ? ".dark " : ""}#features li:nth-child(${n}) h3{color:${title}}` +
  `${dark ? ".dark " : ""}#features li:nth-child(${n}) p{color:${body}}`;
const band = (bg: string, h2: string, dark = false) =>
  `${dark ? ".dark " : ""}#features{background-color:${bg}}${dark ? ".dark " : ""}#features h2{color:${h2}}`;

export const BANDS: Band[] = [
  { key: "0", name: "as palette", css: "" },
  {
    key: "1",
    name: "Navy band · paper, teal, slate cards",
    css:
      band("#14213D", "#F5F7FA") +
      card(1, "#FFFFFF", "#0F766E", "#14213D") +
      card(2, "#0F766E", "#FFFFFF", "#E6FFFA") +
      card(3, "#1E3A5F", "#FFFFFF", "#DCE7F3") +
      band("#0B1220", "#ECEFF4", true) +
      card(1, "#1A2234", "#5EEAD4", "#ECEFF4", true) +
      card(2, "#0F766E", "#FFFFFF", "#E6FFFA", true) +
      card(3, "#1E3A5F", "#FFFFFF", "#DCE7F3", true),
  },
  {
    key: "2",
    name: "Teal band · paper, navy, pale-blue cards",
    css:
      band("#0F766E", "#FFFFFF") +
      card(1, "#FFFFFF", "#0F766E", "#14213D") +
      card(2, "#14213D", "#FFFFFF", "#DCE7F3") +
      card(3, "#CFE8F3", "#14213D", "#14213D") +
      band("#0E5F59", "#ECEFF4", true) +
      card(1, "#1A2234", "#5EEAD4", "#ECEFF4", true) +
      card(2, "#14213D", "#FFFFFF", "#DCE7F3", true) +
      card(3, "#1E3A5F", "#FFFFFF", "#DCE7F3", true),
  },
  {
    key: "3",
    name: "Paper band · navy, teal, pale-blue cards",
    css:
      band("#EEF1F5", "#14213D") +
      card(1, "#14213D", "#FFFFFF", "#DCE7F3") +
      card(2, "#0F766E", "#FFFFFF", "#E6FFFA") +
      card(3, "#CFE8F3", "#14213D", "#14213D") +
      band("#1A2234", "#ECEFF4", true) +
      card(1, "#14213D", "#FFFFFF", "#DCE7F3", true) +
      card(2, "#0F766E", "#FFFFFF", "#E6FFFA", true) +
      card(3, "#1E3A5F", "#FFFFFF", "#DCE7F3", true),
  },
];
