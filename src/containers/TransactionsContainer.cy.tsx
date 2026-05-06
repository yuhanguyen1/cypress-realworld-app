import { MemoryRouter } from "react-router-dom";
import TransactionsContainer from "./TransactionsContainer";

describe("Transactions Container", () => {
  it("should not render transactions", () => {
    cy.mount(
      <MemoryRouter initialEntries={["/"]}>
        <TransactionsContainer />
      </MemoryRouter>
    );
    cy.get("[data-test*=empty-list-header]").should("exist");
  });
  it("should render public transactions", () => {
    cy.intercept("http://localhost:3001/transactions/*", {
      fixture: "public-transactions.json",
    });
    cy.mount(
      <MemoryRouter initialEntries={["/"]}>
        <TransactionsContainer />
      </MemoryRouter>
    );
    cy.get("[data-test*=empty-list-header]").should("not.exist");
    cy.get(".MuiListSubheader-root").should("contain", "Public");
  });
  it("should render contacts transactions", () => {
    cy.intercept("http://localhost:3001/transactions/*", {
      fixture: "public-transactions.json",
    });
    cy.mount(
      <MemoryRouter initialEntries={["/contacts"]}>
        <TransactionsContainer />
      </MemoryRouter>
    );
    cy.get("[data-test*=empty-list-header]").should("not.exist");
    cy.get(".MuiListSubheader-root").should("contain", "Contacts");
  });
  it("should render personal transactions", () => {
    cy.intercept("http://localhost:3001/transactions", {
      fixture: "public-transactions.json",
    });
    cy.mount(
      <MemoryRouter initialEntries={["/personal"]}>
        <TransactionsContainer />
      </MemoryRouter>
    );
    cy.get("[data-test*=empty-list-header]").should("not.exist");
    cy.get(".MuiListSubheader-root").should("contain", "Personal");
  });

  it("sends q in the request when typing in the search input", () => {
    cy.intercept("http://localhost:3001/transactions/public*", {
      fixture: "public-transactions.json",
    }).as("publicReq");

    cy.mount(
      <MemoryRouter initialEntries={["/"]}>
        <TransactionsContainer />
      </MemoryRouter>
    );

    cy.wait("@publicReq");

    cy.get("[data-test=transaction-list-filter-search-input]").type("coffee");

    cy.wait("@publicReq").its("request.url").should("include", "q=coffee");
  });

  it("clear-all button resets the search input and refetches without filter params", () => {
    cy.intercept("http://localhost:3001/transactions/public*", {
      fixture: "public-transactions.json",
    }).as("publicReq");

    cy.mount(
      <MemoryRouter initialEntries={["/"]}>
        <TransactionsContainer />
      </MemoryRouter>
    );

    cy.wait("@publicReq");

    cy.get("[data-test=transaction-list-filter-search-input]").type("coffee");
    cy.wait("@publicReq").its("request.url").should("include", "q=coffee");

    cy.get("[data-test=transaction-list-filter-clear-all-button]").click();
    cy.wait("@publicReq").its("request.url").should("not.include", "q=");
    cy.get("[data-test=transaction-list-filter-search-input]")
      .find("input")
      .should("have.value", "");
  });
});
