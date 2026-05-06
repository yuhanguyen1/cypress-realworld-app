import { faker } from "@faker-js/faker";
import { isEqual } from "lodash/fp";
import { User, NotificationType, Transaction, BankAccount } from "../../../src/models";

type TestTransactionsCtx = {
  receiver?: User;
  authenticatedUser?: User;
  transactionId?: string;
  notificationId?: string;
  bankAccountId?: string;
};

const getFakeAmount = () => parseInt(faker.finance.amount(), 10);
const apiTransactions = `${Cypress.env("apiUrl")}/transactions`;

describe("Transactions API", function () {
  let ctx: TestTransactionsCtx = {};

  before(() => {
    // Hacky workaround to have the e2e tests pass when cy.visit('http://localhost:3000') is called
    cy.request("GET", "/");
  });

  const isSenderOrReceiver = ({ senderId, receiverId }: Transaction) =>
    isEqual(senderId, ctx.authenticatedUser!.id) || isEqual(receiverId, ctx.authenticatedUser!.id);

  beforeEach(function () {
    cy.task("db:seed");

    cy.database("filter", "users").then((users: User[]) => {
      ctx.authenticatedUser = users[0];
      ctx.receiver = users[1];

      return cy.loginByApi(ctx.authenticatedUser.username);
    });

    cy.database("find", "transactions").then((transaction: Transaction) => {
      ctx.transactionId = transaction.id;
    });

    cy.database("find", "notifications").then((notification: NotificationType) => {
      ctx.notificationId = notification.id;
    });

    cy.database("find", "bankaccounts").then((bankaccount: BankAccount) => {
      ctx.bankAccountId = bankaccount.id;
    });
  });

  context("GET /transactions", function () {
    it("gets a list of transactions for user (default)", function () {
      cy.request("GET", `${apiTransactions}`).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.results[0]).to.satisfy(isSenderOrReceiver);
      });
    });

    it("gets a list of pending request transactions for user", function () {
      cy.request({
        method: "GET",
        url: `${apiTransactions}`,
        qs: {
          requestStatus: "pending",
        },
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.results[0]).to.satisfy(isSenderOrReceiver);
      });
    });

    it("gets a list of pending request transactions for user between a time range", function () {
      cy.request({
        method: "GET",
        url: `${apiTransactions}`,
        qs: {
          requestStatus: "pending",
          dateRangeStart: new Date("Jan 01 2018"),
          dateRangeEnd: new Date("Dec 05 2030"),
        },
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.results[0]).to.satisfy(isSenderOrReceiver);
      });
    });
  });

  context("GET /transactions/contacts", function () {
    it("gets a list of transactions for users list of contacts, page one", function () {
      cy.request("GET", `${apiTransactions}/contacts`).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.results).length.to.be.greaterThan(1);
      });
    });

    it("gets a list of transactions for users list of contacts, page two", function () {
      cy.request("GET", `${apiTransactions}/contacts?page=2`).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.results).length.to.be.greaterThan(1);
      });
    });
  });

  context("GET /transactions/public", function () {
    it("gets a list of public transactions", function () {
      cy.request("GET", `${apiTransactions}/public`).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.results).length.to.be.greaterThan(1);
      });
    });
  });

  context("GET /transactions?q=", function () {
    it("filters user transactions by description / sender name / receiver name", function () {
      cy.database("filter", "transactions", {
        senderId: ctx.authenticatedUser!.id,
      }).then((transactions: Transaction[]) => {
        const transaction = transactions[0];
        const word = (transaction.description || "")
          .split(/\s+/)
          .find((w) => w.replace(/[^a-zA-Z]/g, "").length >= 4);
        const needle = (word || "the").replace(/[^a-zA-Z]/g, "").toLowerCase();

        cy.request({
          method: "GET",
          url: `${apiTransactions}`,
          qs: { q: needle },
        }).then((response) => {
          expect(response.status).to.eq(200);
          expect(response.body.results).to.have.length.greaterThan(0);
          response.body.results.forEach((t: any) => {
            expect(t).to.satisfy(isSenderOrReceiver);
            const haystack =
              `${t.description} ${t.senderName} ${t.receiverName} ${t.amount}`.toLowerCase();
            expect(haystack).to.include(needle);
          });
        });
      });
    });

    it("returns no results when search query matches nothing", function () {
      cy.request({
        method: "GET",
        url: `${apiTransactions}`,
        qs: { q: "zzz_no_match_zzz" },
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.results).to.have.length(0);
      });
    });

    it("filters /transactions/public results by query", function () {
      cy.request({
        method: "GET",
        url: `${apiTransactions}/public`,
        qs: { q: "zzz_no_match_zzz" },
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.results).to.have.length(0);
      });
    });

    it("filters /transactions/contacts results by query", function () {
      cy.request({
        method: "GET",
        url: `${apiTransactions}/contacts`,
        qs: { q: "zzz_no_match_zzz" },
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.results).to.have.length(0);
      });
    });
  });

  context("POST /transactions", function () {
    it("creates a new payment", function () {
      cy.request("POST", `${apiTransactions}`, {
        transactionType: "payment",
        source: ctx.bankAccountId,
        receiverId: ctx.receiver!.id,
        description: `Payment: ${ctx.authenticatedUser!.id} to ${ctx.receiver!.id}`,
        amount: getFakeAmount(),
        privacyLevel: "public",
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.transaction.id).to.be.a("string");
        expect(response.body.transaction.status).to.eq("complete");
        expect(response.body.transaction.requestStatus).to.eq(undefined);
      });
    });

    it("creates a new request", function () {
      cy.request("POST", `${apiTransactions}`, {
        transactionType: "request",
        source: ctx.bankAccountId,
        receiverId: ctx.receiver!.id,
        description: `Request: ${ctx.authenticatedUser!.id} from ${ctx.receiver!.id}`,
        amount: getFakeAmount(),
        privacyLevel: "public",
      }).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.transaction.id).to.be.a("string");
        expect(response.body.transaction.status).to.eq("pending");
        expect(response.body.transaction.requestStatus).to.eq("pending");
      });
    });

    it("rejects a payment with a negative amount", function () {
      cy.request({
        method: "POST",
        url: `${apiTransactions}`,
        failOnStatusCode: false,
        body: {
          transactionType: "payment",
          source: ctx.bankAccountId,
          receiverId: ctx.receiver!.id,
          description: "exploit attempt",
          amount: -50,
          privacyLevel: "public",
        },
      }).then((response) => {
        expect(response.status).to.eq(422);
      });
    });

    it("rejects a payment with a zero amount", function () {
      cy.request({
        method: "POST",
        url: `${apiTransactions}`,
        failOnStatusCode: false,
        body: {
          transactionType: "payment",
          source: ctx.bankAccountId,
          receiverId: ctx.receiver!.id,
          description: "zero amount",
          amount: 0,
          privacyLevel: "public",
        },
      }).then((response) => {
        expect(response.status).to.eq(422);
      });
    });

    it("a rejected negative-amount request does not move money", function () {
      cy.database("find", "users", { id: ctx.authenticatedUser!.id }).then((senderBefore: User) => {
        cy.database("find", "users", { id: ctx.receiver!.id }).then((receiverBefore: User) => {
          cy.request({
            method: "POST",
            url: `${apiTransactions}`,
            failOnStatusCode: false,
            body: {
              transactionType: "payment",
              source: ctx.bankAccountId,
              receiverId: ctx.receiver!.id,
              description: "exploit attempt",
              amount: -1000,
              privacyLevel: "public",
            },
          }).then(() => {
            cy.database("find", "users", { id: ctx.authenticatedUser!.id }).then(
              (senderAfter: User) => {
                expect(senderAfter.balance).to.eq(senderBefore.balance);
              }
            );
            cy.database("find", "users", { id: ctx.receiver!.id }).then((receiverAfter: User) => {
              expect(receiverAfter.balance).to.eq(receiverBefore.balance);
            });
          });
        });
      });
    });
  });

  context("PATCH /transactions/:transactionId", function () {
    it("updates a transaction the authenticated user received", function () {
      cy.database("filter", "transactions", {
        receiverId: ctx.authenticatedUser!.id,
        requestStatus: "pending",
      }).then((transactions: Transaction[]) => {
        cy.request("PATCH", `${apiTransactions}/${transactions[0].id}`, {
          requestStatus: "rejected",
        }).then((response) => {
          expect(response.status).to.eq(204);
        });
      });
    });

    it("rejecting a pending request does not move money", function () {
      cy.database("filter", "transactions", {
        receiverId: ctx.authenticatedUser!.id,
        requestStatus: "pending",
      }).then((transactions: Transaction[]) => {
        const target = transactions[0];
        cy.database("find", "users", { id: target.senderId }).then((senderBefore: User) => {
          cy.database("find", "users", { id: target.receiverId }).then((receiverBefore: User) => {
            cy.request("PATCH", `${apiTransactions}/${target.id}`, {
              requestStatus: "rejected",
            }).then(() => {
              cy.database("find", "users", { id: target.senderId }).then((senderAfter: User) => {
                cy.database("find", "users", { id: target.receiverId }).then(
                  (receiverAfter: User) => {
                    expect(senderAfter.balance).to.eq(senderBefore.balance);
                    expect(receiverAfter.balance).to.eq(receiverBefore.balance);
                  }
                );
                cy.database("find", "transactions", { id: target.id }).then(
                  (after: Transaction) => {
                    expect(after.requestStatus).to.eq("rejected");
                    expect(after.status).to.eq("pending");
                  }
                );
              });
            });
          });
        });
      });
    });

    it("accepting a pending request transfers funds from receiver to sender", function () {
      cy.database("filter", "transactions", {
        receiverId: ctx.authenticatedUser!.id,
        requestStatus: "pending",
      }).then((transactions: Transaction[]) => {
        const target = transactions[0];
        cy.database("find", "users", { id: target.senderId }).then((senderBefore: User) => {
          cy.database("find", "users", { id: target.receiverId }).then((receiverBefore: User) => {
            cy.request("PATCH", `${apiTransactions}/${target.id}`, {
              requestStatus: "accepted",
            }).then(() => {
              cy.database("find", "users", { id: target.senderId }).then((senderAfter: User) => {
                cy.database("find", "users", { id: target.receiverId }).then(
                  (receiverAfter: User) => {
                    expect(senderAfter.balance).to.eq(senderBefore.balance + target.amount);
                    expect(receiverAfter.balance).to.eq(receiverBefore.balance - target.amount);
                  }
                );
                cy.database("find", "transactions", { id: target.id }).then(
                  (after: Transaction) => {
                    expect(after.requestStatus).to.eq("accepted");
                    expect(after.status).to.eq("complete");
                  }
                );
              });
            });
          });
        });
      });
    });

    it("returns 403 when a non-receiver attempts to PATCH", function () {
      cy.database("filter", "transactions", {
        senderId: ctx.authenticatedUser!.id,
        requestStatus: "pending",
      }).then((transactions: Transaction[]) => {
        cy.request({
          method: "PATCH",
          url: `${apiTransactions}/${transactions[0].id}`,
          failOnStatusCode: false,
          body: { requestStatus: "accepted" },
        }).then((response) => {
          expect(response.status).to.eq(403);
        });
      });
    });

    it("errors when an invalid field sent", function () {
      cy.request({
        method: "PATCH",
        url: `${apiTransactions}/${ctx.transactionId}`,
        failOnStatusCode: false,
        body: {
          notATransactionField: "not a transaction field",
        },
      }).then((response) => {
        expect(response.status).to.eq(422);
        expect(response.body.errors.length).to.eq(1);
      });
    });
  });
});
