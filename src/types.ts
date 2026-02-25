export interface HalLink {
  href: string;
  title?: string;
  method?: string;
  templated?: boolean;
}

export interface Formattable {
  format: "markdown" | "plain";
  raw: string;
  html: string;
}

export interface CollectionResponse<T> {
  _type: "Collection";
  total: number;
  count: number;
  pageSize: number;
  offset: number;
  _embedded: { elements: T[] };
  _links: {
    self: HalLink;
    nextByOffset?: HalLink;
    previousByOffset?: HalLink;
  };
}

export interface OpenProjectError {
  _type: "Error";
  errorIdentifier: string;
  message: string;
}
