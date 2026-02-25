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

// --- Domain Entity Types (Full HAL Structure) ---

/** Project entity */
export interface Project {
  _type: "Project";
  id: number;
  name: string;
  identifier: string;
  description?: Formattable;
  createdAt: string;
  updatedAt: string;
  status: "active" | "archived";
  _links: {
    self: HalLink;
    categories?: HalLink[];
    customFields?: HalLink[];
  };
}

/** Work Package status reference */
export interface WorkPackageStatus {
  id: number;
  name: string;
}

/** Work Package priority reference */
export interface WorkPackagePriority {
  id: number;
  name: string;
}

/** Work Package type reference */
export interface WorkPackageType {
  id: number;
  name: string;
}

/** Work Package entity */
export interface WorkPackage {
  _type: "WorkPackage";
  id: number;
  subject: string;
  description?: Formattable;
  type: WorkPackageType;
  status: WorkPackageStatus;
  priority?: WorkPackagePriority;
  assignee?: { id: number; name: string };
  createdAt: string;
  updatedAt: string;
  startDate?: string;
  dueDate?: string;
  estimatedTime?: string;
  percentageDone: number;
  lockVersion: number;
  parent?: { id: number; href: string };
  project: { id: number; name: string };
  customFields?: Record<string, unknown>;
  _embedded?: { relations?: Relation[]; children?: WorkPackage[] };
  _links: { self: HalLink; [key: string]: HalLink | HalLink[] };
}

/** User entity */
export interface User {
  _type: "User";
  id: number;
  name: string;
  email: string;
  login: string;
  firstName: string;
  lastName: string;
  avatar: string;
  createdAt: string;
  updatedAt: string;
  _links: { self: HalLink };
}

/** Version (Milestone) entity */
export interface Version {
  _type: "Version";
  id: number;
  name: string;
  description?: Formattable;
  status: "open" | "locked" | "closed";
  sharing: "none" | "descendants" | "hierarchy" | "tree" | "system";
  startDate?: string;
  endDate?: string;
  createdAt: string;
  updatedAt: string;
  project: { id: number; name: string };
  _links: { self: HalLink; definingProject?: HalLink };
}

/** Notification resource reference */
export interface NotificationResource {
  _type: string;
  id: number;
  title?: string;
}

/** Notification entity */
export interface Notification {
  _type: "Notification";
  id: number;
  subject: string;
  reason: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
  resource: NotificationResource;
  actor?: { id: number; name: string };
  _links: { self: HalLink; resource?: HalLink };
}

/** Work Package Relation entity */
export interface Relation {
  _type: "Relation";
  id: number;
  relationType:
    | "relates"
    | "duplicates"
    | "blocks"
    | "precedes"
    | "follows"
    | "includes"
    | "partof"
    | "requires";
  description?: string;
  lag?: number;
  _links: {
    self: HalLink;
    from: HalLink;
    to: HalLink;
  };
}
