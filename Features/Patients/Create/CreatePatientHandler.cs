using Vyracare.Api.Client.Common.Results;
using Vyracare.Api.Client.Common.Time;
using Vyracare.Api.Client.Features.Patients.Shared.Domain;
using Vyracare.Api.Client.Features.Patients.Shared.Ports;

namespace Vyracare.Api.Client.Features.Patients.Create;

/// <summary>
/// Implementa o caso de uso correspondente a esta feature.
/// </summary>
public sealed class CreatePatientHandler
{
    private readonly IPatientRepository _repository;
    private readonly IClock _clock;

/// <summary>
/// Inicializa uma nova instância de CreatePatientHandler.
/// </summary>
    public CreatePatientHandler(IPatientRepository repository, IClock clock)
    {
        _repository = repository;
        _clock = clock;
    }

/// <summary>
/// Executa o caso de uso e devolve o resultado padronizado da operação.
/// </summary>
    public async Task<UseCaseResult<Patient>> HandleAsync(
        CreatePatientRequest request,
        string authorId = "system",
        string authorName = "Sistema Vyracare")
    {
        if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.Cpf))
        {
            return UseCaseResult<Patient>.Failure(UseCaseErrorType.Validation, "FullName and Cpf are required");
        }

        if (await _repository.ExistsByCpfAsync(request.Cpf.Trim()))
        {
            return UseCaseResult<Patient>.Failure(UseCaseErrorType.Conflict, "Ja existe um paciente cadastrado com este CPF.");
        }

        var timestamp = _clock.UtcNow;
        var patient = new Patient
        {
            FullName = request.FullName.Trim(),
            BirthDate = request.BirthDate,
            Gender = request.Gender,
            Cpf = request.Cpf.Trim(),
            Email = request.Email,
            Phone = request.Phone,
            AddressStreet = request.AddressStreet,
            AddressNumber = request.AddressNumber,
            AddressComplement = request.AddressComplement,
            AddressNeighborhood = request.AddressNeighborhood,
            AddressCity = request.AddressCity,
            AddressState = request.AddressState,
            AddressZip = request.AddressZip,
            EmergencyContactName = request.EmergencyContactName,
            EmergencyContactPhone = request.EmergencyContactPhone,
            MainComplaint = request.MainComplaint,
            Objectives = request.Objectives,
            MedicalConditions = request.MedicalConditions,
            Allergies = request.Allergies,
            Medications = request.Medications,
            PreviousSurgeries = request.PreviousSurgeries,
            AestheticProcedures = request.AestheticProcedures,
            SkinType = request.SkinType,
            SunExposure = request.SunExposure,
            Smoking = request.Smoking,
            Alcohol = request.Alcohol,
            PregnantOrBreastfeeding = request.PregnantOrBreastfeeding,
            Contraindications = request.Contraindications is null ? null : new PatientContraindications
            {
                CosmeticsOrBotanicalAllergy = request.Contraindications.CosmeticsOrBotanicalAllergy,
                SkinSensitivity = request.Contraindications.SkinSensitivity,
                SensitizedFacialSkinOrWounds = request.Contraindications.SensitizedFacialSkinOrWounds,
                UsesAcidsOrDermatologicTreatment = request.Contraindications.UsesAcidsOrDermatologicTreatment,
                PacemakerOrImplantedDevice = request.Contraindications.PacemakerOrImplantedDevice,
                EpilepsySeizuresOrCardiacIssue = request.Contraindications.EpilepsySeizuresOrCardiacIssue,
                MetalImplantsInTreatmentArea = request.Contraindications.MetalImplantsInTreatmentArea,
                PhotosensitivityOrLightTriggeredEpilepsy = request.Contraindications.PhotosensitivityOrLightTriggeredEpilepsy,
                UsesPhotosensitizingMedication = request.Contraindications.UsesPhotosensitizingMedication,
                OcularConditionRequiringLightPrecautions = request.Contraindications.OcularConditionRequiringLightPrecautions,
                ActiveDermatologicCondition = request.Contraindications.ActiveDermatologicCondition,
                RecentFacialProcedure = request.Contraindications.RecentFacialProcedure,
                PregnantOrPossiblePregnancy = request.Contraindications.PregnantOrPossiblePregnancy,
                Details = request.Contraindications.Details?.Trim()
            },
            Consent = request.Consent,
            Notes = request.Notes,
            ProfessionalNotes =
            [
                BuildRecordOpenedNote(timestamp, authorId, authorName, request.Notes)
            ],
            CreatedAt = timestamp,
            UpdatedAt = timestamp
        };

        var created = await _repository.AddAsync(patient);
        return UseCaseResult<Patient>.Success(created);
    }

    /// <summary>
    /// Cria o primeiro evento do historico com a nota e a identidade de quem abriu o prontuario.
    /// </summary>
    private static PatientNote BuildRecordOpenedNote(
        DateTime timestamp,
        string authorId,
        string authorName,
        string? openingContent) => new()
    {
        Content = ResolveOpeningContent(openingContent),
        ProcedureName = "Abertura do prontuário",
        Kind = PatientNote.RecordOpenedKind,
        AuthorId = string.IsNullOrWhiteSpace(authorId) ? "system" : authorId,
        AuthorName = string.IsNullOrWhiteSpace(authorName) ? "Sistema Vyracare" : authorName,
        CreatedAt = timestamp
    };

    /// <summary>
    /// Normaliza a nota inicial exibida no historico profissional.
    /// </summary>
    private static string ResolveOpeningContent(string? content) =>
        string.IsNullOrWhiteSpace(content)
            ? "Nenhuma nota registrada na abertura do prontuário."
            : content.Trim();
}
