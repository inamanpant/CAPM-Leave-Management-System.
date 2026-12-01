using { hr as db } from '../db/schema';

@path: 'leave'
service LeaveService {

    @readonly
    entity Employees as projection on db.Employees;

    @readonly
    entity LeaveTypes as projection on db.LeaveTypes;

    @readonly
    entity LeaveRequests as projection on db.LeaveRequests;

    action applyLeave(
        employeeCode : String,
        leaveTypeCode : String,
        startDate : Date,
        endDate : Date,
        reason : String
    ) returns LeaveRequests;

    action approveLeave(
        requestID : UUID,
        managerCode : String,
        remark : String
    ) returns LeaveRequests;

    action rejectLeave(
        requestID : UUID,
        managerCode : String,
        remark : String
    ) returns LeaveRequests;

}