import { expect, test } from "vitest";
import {
  assignStyle,
  setAttribute,
  setCSSProperty,
  setProperty,
} from "./orchestrate.ts";

test("orchestrate restores cleanup stacks in LIFO order", () => {
  const element = document.createElement("div");
  element.setAttribute("data-value", "initial");

  const restoreOne = setAttribute(element, "data-value", "one");
  const restoreTwo = setAttribute(element, "data-value", "two");
  const restoreThree = setAttribute(element, "data-value", "three");

  expect(element.getAttribute("data-value")).toBe("three");

  restoreThree();

  expect(element.getAttribute("data-value")).toBe("two");

  restoreTwo();

  expect(element.getAttribute("data-value")).toBe("one");

  restoreOne();

  expect(element.getAttribute("data-value")).toBe("initial");
});

test("orchestrate defers the initial cleanup until it is current", () => {
  const element = document.createElement("div");
  element.setAttribute("role", "original");

  const restoreOne = setAttribute(element, "role", "one");
  const restoreTwo = setAttribute(element, "role", "two");

  restoreOne();

  expect(element.getAttribute("role")).toBe("two");

  restoreTwo();

  expect(element.getAttribute("role")).toBe("original");

  restoreOne();

  expect(element.getAttribute("role")).toBe("original");
});

test("orchestrate skips disposed entries when restoring previous cleanups", () => {
  const element = document.createElement("div");
  element.setAttribute("data-value", "initial");

  const restoreOne = setAttribute(element, "data-value", "one");
  const restoreTwo = setAttribute(element, "data-value", "two");
  const restoreThree = setAttribute(element, "data-value", "three");

  restoreTwo();

  expect(element.getAttribute("data-value")).toBe("three");

  restoreThree();

  expect(element.getAttribute("data-value")).toBe("one");

  restoreOne();

  expect(element.getAttribute("data-value")).toBe("initial");
});

test("orchestrate defers stale style cleanups", () => {
  const element = document.createElement("div");
  element.style.display = "flex";

  const restoreOne = assignStyle(element, { display: "block" });
  const restoreTwo = assignStyle(element, { display: "none" });

  restoreOne();

  expect(element.style.display).toBe("none");

  restoreTwo();

  expect(element.style.display).toBe("flex");
});

test("setCSSProperty restores the previous value with its priority", () => {
  const element = document.createElement("div");
  element.style.setProperty("overflow-y", "scroll", "important");

  const restore = setCSSProperty(element, "overflow-y", "hidden");

  expect(element.style.getPropertyValue("overflow-y")).toBe("hidden");

  restore();

  expect(element.style.getPropertyValue("overflow-y")).toBe("scroll");
  expect(element.style.getPropertyPriority("overflow-y")).toBe("important");
});

test("setProperty restores the previous value after later changes", () => {
  const element = document.createElement("div");
  element.title = "initial";

  const restoreOne = setProperty(element, "title", "one");
  const restoreTwo = setProperty(element, "title", "two");

  restoreOne();

  expect(element.title).toBe("two");

  restoreTwo();

  expect(element.title).toBe("initial");
});

test("orchestrate keeps element and key cleanup stacks independent", () => {
  const element = document.createElement("div");
  const otherElement = document.createElement("div");

  const restoreElementValue = setAttribute(element, "data-value", "value");
  setAttribute(element, "data-other", "other");
  setAttribute(otherElement, "data-value", "other-value");

  restoreElementValue();

  expect(element.hasAttribute("data-value")).toBe(false);
  expect(element.getAttribute("data-other")).toBe("other");
  expect(otherElement.getAttribute("data-value")).toBe("other-value");
});
