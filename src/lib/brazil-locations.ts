export type BrazilState = {
  uf: string;
  name: string;
  cities: string[];
};

export const BRAZIL_STATES: BrazilState[] = [
  {
    uf: "AC",
    name: "Acre",
    cities: ["Rio Branco", "Cruzeiro do Sul"],
  },
  {
    uf: "AL",
    name: "Alagoas",
    cities: ["Maceió", "Arapiraca", "Maragogi", "São Miguel dos Milagres"],
  },
  {
    uf: "AP",
    name: "Amapá",
    cities: ["Macapá", "Santana"],
  },
  {
    uf: "AM",
    name: "Amazonas",
    cities: ["Manaus", "Parintins"],
  },
  {
    uf: "BA",
    name: "Bahia",
    cities: [
      "Salvador",
      "Porto Seguro",
      "Trancoso",
      "Feira de Santana",
      "Vitória da Conquista",
      "Ilhéus",
      "Praia do Forte",
    ],
  },
  {
    uf: "CE",
    name: "Ceará",
    cities: ["Fortaleza", "Jericoacoara", "Juazeiro do Norte", "Aquiraz"],
  },
  {
    uf: "DF",
    name: "Distrito Federal",
    cities: ["Brasília"],
  },
  {
    uf: "ES",
    name: "Espírito Santo",
    cities: ["Vitória", "Vila Velha", "Guarapari", "Serra"],
  },
  {
    uf: "GO",
    name: "Goiás",
    cities: ["Goiânia", "Caldas Novas", "Anápolis", "Pirenópolis"],
  },
  {
    uf: "MA",
    name: "Maranhão",
    cities: ["São Luís", "Imperatriz", "Barreirinhas"],
  },
  {
    uf: "MT",
    name: "Mato Grosso",
    cities: ["Cuiabá", "Chapada dos Guimarães", "Rondonópolis", "Sinop"],
  },
  {
    uf: "MS",
    name: "Mato Grosso do Sul",
    cities: ["Campo Grande", "Bonito", "Dourados"],
  },
  {
    uf: "MG",
    name: "Minas Gerais",
    cities: [
      "Belo Horizonte",
      "Uberlândia",
      "Juiz de Fora",
      "Ouro Preto",
      "Nova Lima",
      "Contagem",
      "Poços de Caldas",
    ],
  },
  {
    uf: "PA",
    name: "Pará",
    cities: ["Belém", "Santarém", "Alter do Chão", "Marabá"],
  },
  {
    uf: "PB",
    name: "Paraíba",
    cities: ["João Pessoa", "Campina Grande", "Cabedelo"],
  },
  {
    uf: "PR",
    name: "Paraná",
    cities: [
      "Curitiba",
      "Londrina",
      "Maringá",
      "Foz do Iguaçu",
      "Ponta Grossa",
      "Cascavel",
    ],
  },
  {
    uf: "PE",
    name: "Pernambuco",
    cities: [
      "Recife",
      "Olinda",
      "Porto de Galinhas",
      "Caruaru",
      "Fernando de Noronha",
    ],
  },
  {
    uf: "PI",
    name: "Piauí",
    cities: ["Teresina", "Parnaíba", "Luís Correia"],
  },
  {
    uf: "RJ",
    name: "Rio de Janeiro",
    cities: [
      "Rio de Janeiro",
      "Niterói",
      "Armação dos Búzios",
      "Angra dos Reis",
      "Petrópolis",
      "Cabo Frio",
      "Paraty",
    ],
  },
  {
    uf: "RN",
    name: "Rio Grande do Norte",
    cities: ["Natal", "Tibau do Sul (Pipa)", "Mossoró", "São Miguel do Gostoso"],
  },
  {
    uf: "RS",
    name: "Rio Grande do Sul",
    cities: [
      "Porto Alegre",
      "Gramado",
      "Caxias do Sul",
      "Pelotas",
      "Atlântida",
      "Santa Maria",
    ],
  },
  {
    uf: "RO",
    name: "Rondônia",
    cities: ["Porto Velho", "Ji-Paraná"],
  },
  {
    uf: "RR",
    name: "Roraima",
    cities: ["Boa Vista"],
  },
  {
    uf: "SC",
    name: "Santa Catarina",
    cities: [
      "Florianópolis",
      "Balneário Camboriú",
      "Itajaí",
      "Joinville",
      "Blumenau",
      "Garopaba",
      "Camboriú",
    ],
  },
  {
    uf: "SP",
    name: "São Paulo",
    cities: [
      "São Paulo",
      "Campinas",
      "Valinhos",
      "Paulínia",
      "Itu",
      "Cotia",
      "Ribeirão Preto",
      "Santos",
      "Guarujá",
      "São José dos Campos",
      "Sorocaba",
      "Jaguariúna",
      "São Bernardo do Campo",
      "Barueri",
    ],
  },
  {
    uf: "SE",
    name: "Sergipe",
    cities: ["Aracaju"],
  },
  {
    uf: "TO",
    name: "Tocantins",
    cities: ["Palmas", "Araguaína"],
  },
];

export function citiesForState(uf: string): string[] {
  return BRAZIL_STATES.find((s) => s.uf === uf)?.cities ?? [];
}
