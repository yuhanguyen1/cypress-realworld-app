import { Machine, assign } from "xstate";

interface FilterSchema {
  states: {
    dateRange: {
      states: {
        none: {};
        filter: {};
      };
    };
    amountRange: {
      states: {
        none: {};
        filter: {};
      };
    };
    query: {
      states: {
        none: {};
        filter: {};
      };
    };
  };
}

type DateFilterEvent = {
  type: "DATE_FILTER";
  dateRangeStart: string;
  dateRangeEnd: string;
};
type AmountFilterEvent = {
  type: "AMOUNT_FILTER";
  amountMin: string;
  amountMax: string;
};
type QueryFilterEvent = { type: "QUERY_FILTER"; q: string };
type DateResetEvent = { type: "DATE_RESET" };
type AmountResetEvent = { type: "AMOUNT_RESET" };
type QueryResetEvent = { type: "QUERY_RESET" };
type ClearAllEvent = { type: "CLEAR_ALL" };
type FilterEvents =
  | { type: "NONE" }
  | DateFilterEvent
  | AmountFilterEvent
  | QueryFilterEvent
  | DateResetEvent
  | AmountResetEvent
  | QueryResetEvent
  | ClearAllEvent;

export interface FilterContext {}

export const transactionFiltersMachine = Machine<FilterContext, FilterSchema, FilterEvents>(
  {
    id: "filters",
    type: "parallel",
    context: {},
    on: {
      CLEAR_ALL: {
        target: [".dateRange.none", ".amountRange.none", ".query.none"],
      },
    },
    states: {
      dateRange: {
        initial: "none",
        states: {
          none: {
            entry: "resetDateRange",
            on: {
              DATE_FILTER: "filter",
            },
          },
          filter: {
            entry: "setDateRange",
            on: {
              DATE_RESET: "none",
            },
          },
        },
      },
      amountRange: {
        initial: "none",
        states: {
          none: {
            entry: "resetAmountRange",
            on: {
              AMOUNT_FILTER: "filter",
            },
          },
          filter: {
            entry: "setAmountRange",
            on: {
              AMOUNT_RESET: "none",
              AMOUNT_FILTER: "filter",
            },
          },
        },
      },
      query: {
        initial: "none",
        states: {
          none: {
            entry: "resetQuery",
            on: {
              QUERY_FILTER: "filter",
            },
          },
          filter: {
            entry: "setQuery",
            on: {
              QUERY_RESET: "none",
              QUERY_FILTER: "filter",
            },
          },
        },
      },
    },
  },
  {
    actions: {
      setDateRange: assign((ctx: FilterContext, event: any) => ({
        dateRangeStart: event.dateRangeStart,
        dateRangeEnd: event.dateRangeEnd,
      })),
      resetDateRange: assign((ctx: FilterContext, event: any) => ({
        dateRangeStart: undefined,
        dateRangeEnd: undefined,
      })),
      setAmountRange: assign((ctx: FilterContext, event: any) => ({
        amountMin: event.amountMin,
        amountMax: event.amountMax,
      })),
      resetAmountRange: assign((ctx: FilterContext, event: any) => ({
        amountMin: undefined,
        amountMax: undefined,
      })),
      setQuery: assign((ctx: FilterContext, event: any) => ({
        q: event.q,
      })),
      resetQuery: assign((ctx: FilterContext, event: any) => ({
        q: undefined,
      })),
    },
  }
);
