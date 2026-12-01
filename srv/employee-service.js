import cds from "@sap/cds";

import {
    getEmployeeByCode
} from "./lib/employee-utils.js";

export default cds.service.impl(function () {

    this.on("validateEmployee", async (req) => {

        const tx = cds.tx(req);

        const { employeeCode } = req.data;

        return await getEmployeeByCode(
            tx,
            employeeCode
        );
    });

});