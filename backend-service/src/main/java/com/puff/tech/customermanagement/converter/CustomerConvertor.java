package com.puff.tech.customermanagement.converter;

import com.puff.tech.core.utils.HelperUtils;
import com.puff.tech.customermanagement.repository.OrganizationCustomerEntity;
import com.puff.tech.customermanagement.usecase.add.AddCustomerUseCaseRequest;
import com.puff.tech.customermanagement.usecase.get.GetAllCustomerUseCaseResponse;
import com.puff.tech.customermanagement.usecase.update.UpdateCustomerUseCaseRequest;
import com.puff.tech.onboarding.repository.MemberEntity;
import com.puff.tech.security.UserSecurityContext;

import java.math.BigDecimal;
import java.util.Base64;


public class CustomerConvertor {
    private CustomerConvertor(){}


    public static OrganizationCustomerEntity toEntity(AddCustomerUseCaseRequest request, UserSecurityContext context){
        OrganizationCustomerEntity customerEntity= new OrganizationCustomerEntity();
        if(context.memberId() != null) {
            MemberEntity memberEntity = new MemberEntity();
            memberEntity.setId(context.memberId());
            customerEntity.setMember(memberEntity);
        }
        customerEntity.setName(request.name());
        customerEntity.setPhone(HelperUtils.isBlankOrNull(request.phone()) ? "" : request.phone());
        customerEntity.setEmail(HelperUtils.isBlankOrNull(request.email()) ? "" : request.email());
        customerEntity.setAddress(HelperUtils.isBlankOrNull(request.address()) ? "" : request.address());
        customerEntity.setCompany(HelperUtils.isBlankOrNull(request.company()) ? "" : request.company());
        customerEntity.setPan(HelperUtils.isBlankOrNull(request.pan()) ? "" : request.pan());
        customerEntity.setContactPerson(HelperUtils.isBlankOrNull(request.contactPerson()) ? "" : request.contactPerson());
        customerEntity.setSupplier(request.isSupplier());
        customerEntity.setBankAccount(HelperUtils.isBlankOrNull(request.bankAccount()) ? "" :request.bankAccount());
        customerEntity.setCashBalance(request.cashBalance()== null ? BigDecimal.ZERO : request.cashBalance());
        customerEntity.setProfileImage(HelperUtils.isBlankOrNull(request.profileImage()) ? "" : request.profileImage());
        customerEntity.setCustomerSmsSetting(request.customerSmsSetting());
        customerEntity.setSmsLanguage(request.smsLanguage());
        customerEntity.setTransactionHistoryCheck(request.transactionHistoryCheck());
        customerEntity.setCreatedBy(context.subject());
        customerEntity.setUpdatedBy(context.subject());

        return customerEntity;
    }

    public static GetAllCustomerUseCaseResponse toResponse(OrganizationCustomerEntity customerEntity){
        return new GetAllCustomerUseCaseResponse(
                customerEntity.getId(),
                customerEntity.getName(),
                customerEntity.getPhone(),
                customerEntity.getEmail(),
                customerEntity.getAddress(),
                customerEntity.getCompany(),
                customerEntity.getPan(),
                customerEntity.getContactPerson(),
                customerEntity.getBankAccount(),
                customerEntity.getCashBalance(),
                customerEntity.getProfileImage(),
                customerEntity.getCreatedBy(),
                customerEntity.getCreatedAt(),
                customerEntity.getUpdatedBy(),
                customerEntity.getUpdatedAt()

        );
    }

    public static OrganizationCustomerEntity updateRequestToEntity(OrganizationCustomerEntity customerEntity, UpdateCustomerUseCaseRequest request) {

        if (request.name() != null) {
            customerEntity.setName(request.name());
        }
        if (request.phone() != null) {
            customerEntity.setPhone(request.phone());
        }
        if (request.email() != null) {
            customerEntity.setEmail(request.email());
        }
        if (request.address() != null) {
            customerEntity.setAddress(request.address());
        }
        if (request.company() != null) {
            customerEntity.setCompany(request.company());
        }
        if (request.pan() != null) {
            customerEntity.setPan(request.pan());
        }
        if (request.contactPerson() != null) {
            customerEntity.setContactPerson(request.contactPerson());
        }
        if (request.bankAccount() != null) {
            customerEntity.setBankAccount(request.bankAccount());
        }
        if (request.cashBalance() != null) {
            customerEntity.setCashBalance(request.cashBalance());
        }
        if (request.profileImage() != null) {
            customerEntity.setProfileImage(request.profileImage());
        }

        return customerEntity;

    }

    private static String getImageBase64String(byte[] src){
        return Base64.getEncoder().encodeToString(src);
    }


}
