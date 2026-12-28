export interface ImportProblem {
  readonly title: string;
  readonly advice: string;
}

export interface ReadTree {
  readonly gedcom: string;
  readonly peopleCount: number;
  readonly hasStartPerson: boolean;
}
