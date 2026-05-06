import React, { useEffect, useState } from "react";
import { styled } from "@mui/material/styles";
import {
  Paper,
  Grid,
  TextField,
  InputAdornment,
  IconButton,
  Button,
  Tooltip,
} from "@mui/material";
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  FilterAltOff as FilterAltOffIcon,
} from "@mui/icons-material";
import {
  TransactionDateRangePayload,
  TransactionAmountRangePayload,
  TransactionSearchPayload,
} from "../models";
import TransactionListDateRangeFilter from "./TransactionDateRangeFilter";
import TransactionListAmountRangeFilter from "./TransactionListAmountRangeFilter";
import { debounce } from "lodash/fp";

const PREFIX = "TransactionListFilters";

const classes = {
  paper: `${PREFIX}-paper`,
  searchField: `${PREFIX}-searchField`,
};

const StyledPaper = styled(Paper)(({ theme }) => ({
  [`&.${classes.paper}`]: {
    padding: theme.spacing(2),
    display: "flex",
    overflow: "auto",
    flexDirection: "column",
  },
  [`& .${classes.searchField}`]: {
    minWidth: theme.spacing(30),
  },
}));

export type TransactionListFiltersProps = {
  sendFilterEvent: Function;
  dateRangeFilters: TransactionDateRangePayload;
  amountRangeFilters: TransactionAmountRangePayload;
  searchFilters: TransactionSearchPayload;
};

const TransactionListFilters: React.FC<TransactionListFiltersProps> = ({
  sendFilterEvent,
  dateRangeFilters,
  amountRangeFilters,
  searchFilters,
}) => {
  const filterDateRange = (payload: TransactionDateRangePayload) =>
    sendFilterEvent("DATE_FILTER", payload);
  const resetDateRange = () => sendFilterEvent("DATE_RESET");

  const filterAmountRange = debounce(200, (payload: TransactionAmountRangePayload) =>
    sendFilterEvent("AMOUNT_FILTER", payload)
  );
  const resetAmountRange = () => sendFilterEvent("AMOUNT_RESET");

  const debouncedSendQuery = React.useMemo(
    () =>
      debounce(300, (value: string) => {
        const trimmed = value.trim();
        if (trimmed) {
          sendFilterEvent("QUERY_FILTER", { q: trimmed });
        } else {
          sendFilterEvent("QUERY_RESET");
        }
      }),
    [sendFilterEvent]
  );

  const [queryInput, setQueryInput] = useState<string>(searchFilters?.q ?? "");

  useEffect(() => {
    if ((searchFilters?.q ?? "") !== queryInput) {
      setQueryInput(searchFilters?.q ?? "");
    }
    // Only sync from machine -> input when the upstream value changes (e.g. CLEAR_ALL).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchFilters?.q]);

  const handleQueryChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setQueryInput(next);
    debouncedSendQuery(next);
  };

  const handleQueryClear = () => {
    setQueryInput("");
    debouncedSendQuery.cancel?.();
    sendFilterEvent("QUERY_RESET");
  };

  const hasAnyFilter =
    Boolean(searchFilters?.q) ||
    Boolean(dateRangeFilters?.dateRangeStart) ||
    Boolean(amountRangeFilters?.amountMin !== undefined && amountRangeFilters?.amountMax !== undefined);

  const handleClearAll = () => {
    setQueryInput("");
    debouncedSendQuery.cancel?.();
    sendFilterEvent("CLEAR_ALL");
  };

  return (
    <StyledPaper className={classes.paper} elevation={0}>
      <Grid
        container
        direction="row"
        justifyContent="flex-start"
        alignItems="center"
        spacing={1}
      >
        <Grid item xs={12} md="auto">
          <TextField
            data-test="transaction-list-filter-search-input"
            className={classes.searchField}
            variant="outlined"
            size="small"
            placeholder="Search by name, description, or amount"
            value={queryInput}
            onChange={handleQueryChange}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: queryInput ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={handleQueryClear}
                    data-test="transaction-list-filter-search-clear-button"
                    aria-label="Clear search"
                  >
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : null,
            }}
            inputProps={{ "aria-label": "Search transactions" }}
          />
        </Grid>
        <Grid item>
          <TransactionListDateRangeFilter
            filterDateRange={filterDateRange}
            dateRangeFilters={dateRangeFilters}
            resetDateRange={resetDateRange}
          />
        </Grid>
        <Grid item>
          <TransactionListAmountRangeFilter
            filterAmountRange={filterAmountRange}
            amountRangeFilters={amountRangeFilters}
            resetAmountRange={resetAmountRange}
          />
        </Grid>
        {hasAnyFilter && (
          <Grid item>
            <Tooltip title="Clear all filters">
              <Button
                size="small"
                variant="text"
                onClick={handleClearAll}
                startIcon={<FilterAltOffIcon fontSize="small" />}
                data-test="transaction-list-filter-clear-all-button"
              >
                Clear all
              </Button>
            </Tooltip>
          </Grid>
        )}
      </Grid>
    </StyledPaper>
  );
};

export default TransactionListFilters;
