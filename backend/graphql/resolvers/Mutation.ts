import {
  createBankAccountForUser,
  getBankAccountById,
  removeBankAccountById,
} from "../../database";

const Mutation = {
  createBankAccount: (obj: any, args: any, ctx: any) => {
    return createBankAccountForUser(ctx.user.id, args);
  },
  deleteBankAccount: (obj: any, args: any, ctx: any) => {
    const account = getBankAccountById(args.id);
    if (!account || account.userId !== ctx.user.id) {
      return false;
    }
    removeBankAccountById(args.id);
    return true;
  },
};

export default Mutation;
