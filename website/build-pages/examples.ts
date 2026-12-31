import type { ComponentType, LazyExoticComponent } from "react";
import type { Component } from "solid-js";
// @ts-ignore
import examples, { solidExamples as solid } from "../.pages/examples.js";

export default examples as unknown as Record<
  string,
  LazyExoticComponent<ComponentType<any>>
>;

export const solidExamples = solid as unknown as Record<string, Component>;
